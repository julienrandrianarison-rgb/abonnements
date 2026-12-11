import { Pool } from "pg";
const g = globalThis as unknown as { pool?: Pool };
export const pool = g.pool ?? new Pool({
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, host: process.env.DB_HOTE,
  port: Number(process.env.DB_PORT || 5432), database: process.env.DB_DB, max: 5,
  ssl: process.env.DB_SSL === "false" ? undefined : { rejectUnauthorized: false },
});
g.pool = pool;
export const STATUTS = ["non_abonne", "abonne", "desabonne", "rebond", "plaint"] as const;
// Statut posé lors d'un désabonnement. "desabonne" évite de réécrire à quelqu'un qui a refusé ; mettez "non_abonne" si vous préférez.
export const STATUT_DESABONNEMENT = "desabonne";
// Campagnes
export const STATUTS_CAMPAGNE = ["brouillon", "planifiee", "en_cours", "en_pause", "terminee", "archivee"] as const;
export const STATUTS_ENVOI = ["en_attente", "envoye", "ouvert", "clique", "erreur", "exclu"] as const;
// Retrouve le prospect d'un template grâce au token de désabonnement présent dans son HTML (alias c = email_contenus, p = prospects_entreprises).
export const JOIN_TOKEN = `LEFT JOIN prospects_entreprises p ON p.token_desabonnement = substring(c.html_brut from 'token=([a-f0-9]+)')`;
// Date JS -> valeur d'un <input type="datetime-local">
export const versInputDate = (d?: Date | null) => d ? new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : "";
