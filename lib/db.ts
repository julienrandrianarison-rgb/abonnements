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
