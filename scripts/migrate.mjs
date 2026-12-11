import pg from "pg";
if (!process.env.DB_HOTE) { console.log("DB_HOTE absent : migrations ignorées"); process.exit(0); }
const c = new pg.Client({ user: process.env.DB_USER, password: process.env.DB_PASSWORD, host: process.env.DB_HOTE,
  port: Number(process.env.DB_PORT || 5432), database: process.env.DB_DB,
  ssl: process.env.DB_SSL === "false" ? undefined : { rejectUnauthorized: false } });
const migrations = [
  ["001_prospects", `CREATE SEQUENCE IF NOT EXISTS prospects_entreprises_id_seq;
   CREATE TABLE IF NOT EXISTS prospects_entreprises (id bigint PRIMARY KEY DEFAULT nextval('prospects_entreprises_id_seq'),
   nom_entreprise varchar(255) NOT NULL, localisation text, site_web text, telephones text, emails text, requete varchar(255),
   date_import timestamptz NOT NULL DEFAULT now(), date_mise_a_jour timestamptz NOT NULL DEFAULT now(),
   statut_abonnement varchar(20) NOT NULL DEFAULT 'non_abonne' CHECK (statut_abonnement IN ('non_abonne','abonne','desabonne','rebond','plaint')),
   est_abonne boolean NOT NULL DEFAULT false, date_abonnement timestamptz, date_desabonnement timestamptz, motif_desabonnement text,
   source_inscription varchar(100) DEFAULT 'scraping_google_maps', double_optin_confirme boolean NOT NULL DEFAULT false,
   date_confirmation_optin timestamptz, token_desabonnement varchar(128) UNIQUE, nb_emails_envoyes int NOT NULL DEFAULT 0,
   nb_emails_ouverts int NOT NULL DEFAULT 0, nb_clics int NOT NULL DEFAULT 0, dernier_email_envoye_le timestamptz,
   derniere_ouverture_le timestamptz, dernier_clic_le timestamptz, email_invalide boolean NOT NULL DEFAULT false,
   raison_erreur_email varchar(255), segment_activite varchar(100), zone_geographique varchar(100), notes_prospection text,
   email_principal text, telephone_principal text, autres_contacts text);
   CREATE UNIQUE INDEX IF NOT EXISTS idx_prospects_nom_localisation ON prospects_entreprises (lower(nom_entreprise::text), lower(COALESCE(localisation, ''::text)));
   CREATE INDEX IF NOT EXISTS idx_prospects_statut_abo ON prospects_entreprises (statut_abonnement);`],
  ["002_tokens", `UPDATE prospects_entreprises SET token_desabonnement = md5(random()::text || id::text || clock_timestamp()::text) || md5(random()::text) WHERE token_desabonnement IS NULL;
   CREATE INDEX IF NOT EXISTS idx_prospects_email_principal ON prospects_entreprises (lower(email_principal));`],
  ["003_email_contenus", `CREATE TABLE IF NOT EXISTS email_contenus (id serial PRIMARY KEY, email_id integer NOT NULL, html_brut text NOT NULL,
   titre_brut text, created_at timestamptz DEFAULT CURRENT_TIMESTAMP, texte_brut text);
   CREATE INDEX IF NOT EXISTS idx_email_contenus_email_id ON email_contenus (email_id);`],
  // Campagnes : table campagne_mailing, colonnes d'envoi + id_campagne sur email_contenus (1 campagne -> N templates),
  // table de liaison campagne_prospects (N campagnes <-> N prospects). Idempotent : ne touche pas aux objets déjà créés en production.
  ["004_campagnes", `CREATE SEQUENCE IF NOT EXISTS campagne_mailing_id_seq;
   CREATE TABLE IF NOT EXISTS campagne_mailing (id bigint PRIMARY KEY DEFAULT nextval('campagne_mailing_id_seq'), nom text NOT NULL,
   description text, statut text NOT NULL DEFAULT 'brouillon', date_debut timestamp, date_fin timestamp,
   created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP);
   ALTER TABLE email_contenus ADD COLUMN IF NOT EXISTS sent_email boolean NOT NULL DEFAULT false,
     ADD COLUMN IF NOT EXISTS date_sent_email timestamp, ADD COLUMN IF NOT EXISTS status_sent_email integer NOT NULL DEFAULT 0,
     ADD COLUMN IF NOT EXISTS id_campagne bigint;
   DO $$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_email_contenus_campagne') THEN
       ALTER TABLE email_contenus ADD CONSTRAINT fk_email_contenus_campagne FOREIGN KEY (id_campagne) REFERENCES campagne_mailing (id) ON DELETE SET NULL;
     END IF; END $$;
   CREATE INDEX IF NOT EXISTS idx_email_contenus_id_campagne ON email_contenus (id_campagne);
   CREATE INDEX IF NOT EXISTS idx_campagne_mailing_statut ON campagne_mailing (statut);
   CREATE TABLE IF NOT EXISTS campagne_prospects (id bigserial PRIMARY KEY,
     id_campagne bigint NOT NULL REFERENCES campagne_mailing (id) ON DELETE CASCADE,
     id_prospect bigint NOT NULL REFERENCES prospects_entreprises (id) ON DELETE CASCADE,
     id_email_contenu integer REFERENCES email_contenus (id) ON DELETE SET NULL,
     statut_envoi varchar(20) NOT NULL DEFAULT 'en_attente' CHECK (statut_envoi IN ('en_attente','envoye','ouvert','clique','erreur','exclu')),
     date_ajout timestamptz NOT NULL DEFAULT now(), date_envoi timestamptz,
     CONSTRAINT campagne_prospects_unique UNIQUE (id_campagne, id_prospect));
   CREATE INDEX IF NOT EXISTS idx_campagne_prospects_prospect ON campagne_prospects (id_prospect);
   CREATE INDEX IF NOT EXISTS idx_campagne_prospects_email ON campagne_prospects (id_email_contenu);`],
];
await c.connect();
await c.query("CREATE TABLE IF NOT EXISTS schema_migrations (nom text PRIMARY KEY, applique_le timestamptz DEFAULT now())");
for (const [nom, sql] of migrations) {
  const { rowCount } = await c.query("SELECT 1 FROM schema_migrations WHERE nom=$1", [nom]);
  if (rowCount) continue;
  await c.query("BEGIN"); await c.query(sql); await c.query("INSERT INTO schema_migrations(nom) VALUES($1)", [nom]); await c.query("COMMIT");
  console.log("Migration appliquée :", nom);
}
await c.end();
