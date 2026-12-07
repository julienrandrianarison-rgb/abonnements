# Gestion des abonnements

Next.js 15 (App Router) + PostgreSQL. Pages : `/login`, `/dashboard` (liste, filtres, CRUD), `/abonnement`, `/desabonnement?token=...`.

## Déploiement Vercel
1. Importez le dossier dans Vercel.
2. Variables d'environnement : `DB_USER`, `DB_PASSWORD`, `DB_HOTE`, `DB_PORT`, `DB_DB`, `DB_SSL` (`false` si la base n'a pas SSL), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AUTH_SECRET`.
3. Déployez : les migrations (`scripts/migrate.mjs`) s'exécutent pendant le build (table `schema_migrations`, tokens de désabonnement générés pour les prospects existants).

Lien à mettre dans vos emails : `https://VOTRE-DOMAINE/desabonnement?token={{token_desabonnement}}`.
Le statut posé au désabonnement se règle dans `lib/db.ts` (`STATUT_DESABONNEMENT`).
# abonnements
