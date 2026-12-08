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
