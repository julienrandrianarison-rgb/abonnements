# Gestion des abonnements & campagnes mailing

Next.js 15 (App Router) + PostgreSQL. Pages : `/login`, `/dashboard` (prospects : liste, filtres, CRUD), `/dashboard/campagnes` (campagnes : CRUD, templates, prospects), `/dashboard/emails` (templates), `/abonnement`, `/desabonnement?token=...`.

## Déploiement Vercel
1. Importez le dossier dans Vercel.
2. Variables d'environnement : `DB_USER`, `DB_PASSWORD`, `DB_HOTE`, `DB_PORT`, `DB_DB`, `DB_SSL` (`false` si la base n'a pas SSL), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AUTH_SECRET`.
3. Déployez : les migrations (`scripts/migrate.mjs`) s'exécutent pendant le build (table `schema_migrations`). La migration `004_campagnes` est idempotente : elle ne recrée pas `campagne_mailing` ni la colonne `email_contenus.id_campagne` si elles existent déjà, et ajoute seulement ce qui manque (table `campagne_prospects`, index).

Lien à mettre dans vos emails : `https://VOTRE-DOMAINE/desabonnement?token={{token_desabonnement}}`.
Le statut posé au désabonnement se règle dans `lib/db.ts` (`STATUT_DESABONNEMENT`).

---

## Module « Campagnes mailing »

### Menu Campagnes (`/dashboard/campagnes`)
- **CRUD** : créer, modifier (nom, description, statut, dates de début/fin), dupliquer, supprimer une campagne.
- **Templates** : rattacher un template à la campagne, rattacher d'un clic **tous les templates sans campagne**, retirer un template. Depuis `/dashboard/emails`, chaque template a aussi un sélecteur « Campagne » et la liste se filtre par campagne.
- **Prospects** : ajouter en masse les prospects filtrés (recherche, statut d'abonnement, exclusion des emails invalides / désabonnés / plaintes / rebonds), **ajouter les destinataires des templates** (prospect retrouvé par le token de désabonnement du HTML), changer le statut d'envoi, retirer un prospect, vider la liste.
- La fiche d'un prospect (`/dashboard/{id}`) liste ses campagnes.

Statuts de campagne (`campagne_mailing.statut`) : `brouillon`, `planifiee`, `en_cours`, `en_pause`, `terminee`, `archivee` (liste dans `lib/db.ts`).

### Les 4 tables et leurs liens

```
campagne_mailing (1) ──< email_contenus.id_campagne          1 campagne → N templates
campagne_mailing (1) ──< campagne_prospects >── (1) prospects_entreprises   N ↔ N
campagne_prospects.id_email_contenu ──> email_contenus       template envoyé à ce prospect (facultatif)
email_contenus.html_brut « token=... » ──> prospects_entreprises.token_desabonnement   (lien historique)
```

Un template n'appartient qu'à **une** campagne (clé `id_campagne` déjà présente dans `email_contenus`). Un prospect peut être dans **plusieurs** campagnes : il faut donc la table de liaison ci-dessous.

### Nouvelle table de liaison : `campagne_prospects`

```sql
CREATE TABLE IF NOT EXISTS public.campagne_prospects
(
    id               bigserial PRIMARY KEY,
    id_campagne      bigint  NOT NULL REFERENCES public.campagne_mailing (id)      ON DELETE CASCADE,
    id_prospect      bigint  NOT NULL REFERENCES public.prospects_entreprises (id) ON DELETE CASCADE,
    id_email_contenu integer          REFERENCES public.email_contenus (id)        ON DELETE SET NULL,
    statut_envoi     varchar(20) NOT NULL DEFAULT 'en_attente'
                     CHECK (statut_envoi IN ('en_attente','envoye','ouvert','clique','erreur','exclu')),
    date_ajout       timestamptz NOT NULL DEFAULT now(),
    date_envoi       timestamptz,
    CONSTRAINT campagne_prospects_unique UNIQUE (id_campagne, id_prospect)
);
CREATE INDEX IF NOT EXISTS idx_campagne_prospects_prospect ON public.campagne_prospects (id_prospect);
CREATE INDEX IF NOT EXISTS idx_campagne_prospects_email    ON public.campagne_prospects (id_email_contenu);
CREATE INDEX IF NOT EXISTS idx_email_contenus_id_campagne  ON public.email_contenus (id_campagne);
```

Suppressions : supprimer une campagne garde ses templates (`id_campagne` → NULL) et efface ses lignes de liaison ; supprimer un prospect efface ses lignes de liaison ; supprimer un template laisse la liaison avec `id_email_contenu` à NULL.

### Requêtes utiles

**1. Vue complète : les 4 tables reliées**
```sql
SELECT m.id AS id_campagne, m.nom AS campagne, m.statut,
       p.id AS id_prospect, p.nom_entreprise, p.email_principal, p.statut_abonnement,
       cp.statut_envoi, cp.date_envoi,
       e.id AS id_template, e.titre_brut, e.sent_email
FROM campagne_mailing m
JOIN campagne_prospects cp     ON cp.id_campagne = m.id
JOIN prospects_entreprises p   ON p.id = cp.id_prospect
LEFT JOIN email_contenus e     ON e.id = cp.id_email_contenu
WHERE m.id = :id_campagne
ORDER BY p.nom_entreprise;
```

**2. Créer une campagne et y rattacher tous les templates sans campagne**
```sql
WITH c AS (
  INSERT INTO campagne_mailing (nom, description, statut)
  VALUES ('Campagne décembre 2026', 'Relance fin d’année', 'brouillon')
  RETURNING id
)
UPDATE email_contenus e SET id_campagne = c.id
FROM c WHERE e.id_campagne IS NULL
RETURNING e.id, e.id_campagne;
```

**3. Ajouter à une campagne tous les prospects joignables**
```sql
INSERT INTO campagne_prospects (id_campagne, id_prospect)
SELECT :id_campagne, p.id
FROM prospects_entreprises p
WHERE NOT p.email_invalide
  AND p.statut_abonnement NOT IN ('desabonne','plaint','rebond')
  AND COALESCE(trim(p.email_principal), '') <> ''
ON CONFLICT (id_campagne, id_prospect) DO NOTHING;
```

**4. Relier les prospects aux templates de la campagne (via le token du HTML)**
```sql
INSERT INTO campagne_prospects (id_campagne, id_prospect, id_email_contenu, statut_envoi, date_envoi)
SELECT DISTINCT ON (p.id) e.id_campagne, p.id, e.id,
       CASE WHEN e.sent_email THEN 'envoye' ELSE 'en_attente' END, e.date_sent_email
FROM email_contenus e
JOIN prospects_entreprises p
  ON p.token_desabonnement = substring(e.html_brut from 'token=([a-f0-9]+)')
WHERE e.id_campagne = :id_campagne
ORDER BY p.id, e.created_at DESC NULLS LAST
ON CONFLICT (id_campagne, id_prospect) DO UPDATE SET
  id_email_contenu = COALESCE(campagne_prospects.id_email_contenu, EXCLUDED.id_email_contenu),
  statut_envoi = CASE WHEN campagne_prospects.statut_envoi = 'en_attente' THEN EXCLUDED.statut_envoi ELSE campagne_prospects.statut_envoi END,
  date_envoi   = COALESCE(campagne_prospects.date_envoi, EXCLUDED.date_envoi);
```

**5. Statistiques par campagne**
```sql
SELECT m.id, m.nom, m.statut,
       (SELECT count(*) FROM email_contenus e WHERE e.id_campagne = m.id)              AS nb_templates,
       count(cp.id)                                                                   AS nb_prospects,
       count(cp.id) FILTER (WHERE cp.statut_envoi IN ('envoye','ouvert','clique'))    AS nb_envoyes,
       count(cp.id) FILTER (WHERE cp.statut_envoi IN ('ouvert','clique'))             AS nb_ouverts,
       count(cp.id) FILTER (WHERE cp.statut_envoi = 'clique')                         AS nb_clics,
       count(cp.id) FILTER (WHERE cp.statut_envoi = 'erreur')                         AS nb_erreurs
FROM campagne_mailing m
LEFT JOIN campagne_prospects cp ON cp.id_campagne = m.id
GROUP BY m.id
ORDER BY m.updated_at DESC;
```

**6. Prospects à envoyer (en attente, toujours joignables)**
```sql
SELECT p.id, p.email_principal, p.token_desabonnement, e.id AS id_template, e.titre_brut
FROM campagne_prospects cp
JOIN prospects_entreprises p ON p.id = cp.id_prospect
LEFT JOIN email_contenus e   ON e.id = cp.id_email_contenu
WHERE cp.id_campagne = :id_campagne
  AND cp.statut_envoi = 'en_attente'
  AND NOT p.email_invalide
  AND p.statut_abonnement NOT IN ('desabonne','plaint','rebond');
```

**7. Après un envoi : mettre à jour la liaison et les compteurs du prospect**
```sql
UPDATE campagne_prospects SET statut_envoi = 'envoye', date_envoi = now()
WHERE id_campagne = :id_campagne AND id_prospect = :id_prospect;

UPDATE email_contenus SET sent_email = true, date_sent_email = now(), status_sent_email = 1
WHERE id = :id_template;

UPDATE prospects_entreprises SET nb_emails_envoyes = nb_emails_envoyes + 1, dernier_email_envoye_le = now()
WHERE id = :id_prospect;
```

**8. Campagnes d'un prospect / détacher**
```sql
SELECT m.id, m.nom, m.statut, cp.statut_envoi
FROM campagne_prospects cp JOIN campagne_mailing m ON m.id = cp.id_campagne
WHERE cp.id_prospect = :id_prospect;

UPDATE email_contenus SET id_campagne = NULL WHERE id = :id_template;                       -- détacher un template
DELETE FROM campagne_prospects WHERE id_campagne = :id_campagne AND id_prospect = :id_prospect;  -- retirer un prospect
```

---

## Corrections responsive
- **Cause principale** : `.input`, `.btn`, `.btn-ghost`, `label` et `h1` étaient déclarés hors des couches Tailwind v4, donc ils écrasaient les classes utilitaires (`w-auto`, `m-0`, `font-normal`, `bg-danger`, `px-*`…). Ils sont maintenant dans `@layer base` / `@layer components` (`app/globals.css`).
- En-tête : navigation sur sa propre ligne et défilable sur mobile, lien actif mis en évidence.
- Listes prospects et campagnes : **cartes sur mobile**, tableau à partir de 768 px ; la cellule d'actions n'est plus un `<td>` en `flex` (cela cassait le tableau).
- Formulaires de filtre qui passent à la ligne, emails longs coupés, titres qui ne débordent plus, marges latérales sur `/abonnement` et `/desabonnement`, liste des templates moins haute sur mobile, aperçu email moins haut sur téléphone.
- Confirmation avant les suppressions (prospect, campagne, vidage de liste).
