"use server";
import { pool, STATUTS_CAMPAGNE, STATUTS_ENVOI, JOIN_TOKEN } from "@/lib/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { verifierSession } from "@/lib/auth";

async function garde() { if (!(await verifierSession((await cookies()).get("session")?.value))) redirect("/login"); }
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const coche = (f: FormData, k: string) => f.get(k) === "on";
function num(f: FormData, k: string) {
  const n = Number(f.get(k));
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`Paramètre ${k} invalide`);
  return n;
}
// Revient sur la page d'origine (champ caché "retour") avec un message.
function retour(f: FormData, msg: string): never {
  let r = txt(f, "retour");
  if (!r.startsWith("/dashboard")) r = `/dashboard/campagnes/${txt(f, "id_campagne")}`;
  revalidatePath("/dashboard", "layout");
  redirect(`${r}${r.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`);
}
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/* ---------- CRUD campagne ---------- */
export async function enregistrerCampagne(f: FormData) {
  await garde();
  const id = txt(f, "id");
  const base = id ? `/dashboard/campagnes/${num(f, "id")}` : "/dashboard/campagnes/nouvelle";
  const nom = txt(f, "nom");
  const statut = (STATUTS_CAMPAGNE as readonly string[]).includes(txt(f, "statut")) ? txt(f, "statut") : "brouillon";
  const debut = txt(f, "date_debut") || null, fin = txt(f, "date_fin") || null;
  if (!nom) redirect(`${base}?e=nom`);
  if (debut && fin && fin < debut) redirect(`${base}?e=dates`);
  const v = [nom, txt(f, "description") || null, statut, debut, fin];
  if (id) {
    await pool.query(`UPDATE campagne_mailing SET nom=$1, description=$2, statut=$3, date_debut=$4, date_fin=$5, updated_at=now() WHERE id=$6`, [...v, num(f, "id")]);
    revalidatePath("/dashboard", "layout"); redirect(`${base}?msg=${encodeURIComponent("Campagne enregistrée.")}`);
  }
  const { rows } = await pool.query(`INSERT INTO campagne_mailing (nom, description, statut, date_debut, date_fin) VALUES ($1,$2,$3,$4,$5) RETURNING id`, v);
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/campagnes/${rows[0].id}?msg=${encodeURIComponent("Campagne créée. Rattachez maintenant ses templates et ses prospects.")}`);
}

export async function supprimerCampagne(f: FormData) {
  await garde();
  // email_contenus.id_campagne passe à NULL (ON DELETE SET NULL), les lignes campagne_prospects sont supprimées (CASCADE).
  await pool.query("DELETE FROM campagne_mailing WHERE id=$1", [num(f, "id_campagne")]);
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/campagnes?msg=${encodeURIComponent("Campagne supprimée. Ses templates sont conservés, sans campagne.")}`);
}

export async function dupliquerCampagne(f: FormData) {
  await garde();
  const src = num(f, "id_campagne");
  const c = await pool.connect();
  let nouvelle: number;
  try {
    await c.query("BEGIN");
    const { rows } = await c.query(`INSERT INTO campagne_mailing (nom, description, statut, date_debut, date_fin)
      SELECT nom || ' (copie)', description, 'brouillon', date_debut, date_fin FROM campagne_mailing WHERE id=$1 RETURNING id`, [src]);
    if (!rows[0]) throw new Error("Campagne introuvable");
    nouvelle = rows[0].id;
    await c.query(`INSERT INTO campagne_prospects (id_campagne, id_prospect) SELECT $1, id_prospect FROM campagne_prospects WHERE id_campagne=$2`, [nouvelle, src]);
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/campagnes/${nouvelle}?msg=${encodeURIComponent("Copie créée avec les mêmes prospects. Un template n’appartient qu’à une campagne : rattachez-en de nouveaux.")}`);
}

/* ---------- Templates (email_contenus.id_campagne) ---------- */
export async function lierTemplate(f: FormData) {
  await garde();
  const camp = txt(f, "id_campagne") ? num(f, "id_campagne") : null; // vide = détacher
  await pool.query("UPDATE email_contenus SET id_campagne=$1 WHERE id=$2", [camp, num(f, "id_template")]);
  retour(f, camp ? "Template rattaché à la campagne." : "Template détaché de sa campagne.");
}
export async function lierTousTemplates(f: FormData) {
  await garde();
  const { rowCount } = await pool.query("UPDATE email_contenus SET id_campagne=$1 WHERE id_campagne IS NULL", [num(f, "id_campagne")]);
  retour(f, `${pluriel(rowCount ?? 0, "template")} rattaché${(rowCount ?? 0) > 1 ? "s" : ""}.`);
}
export async function retirerTemplate(f: FormData) {
  await garde();
  await pool.query("UPDATE email_contenus SET id_campagne=NULL WHERE id=$1 AND id_campagne=$2", [num(f, "id_template"), num(f, "id_campagne")]);
  retour(f, "Template retiré de la campagne.");
}

/* ---------- Prospects (table de liaison campagne_prospects) ---------- */
export async function ajouterProspects(f: FormData) {
  await garde();
  const statut = txt(f, "statut");
  const { rowCount } = await pool.query(`INSERT INTO campagne_prospects (id_campagne, id_prospect)
    SELECT $1, p.id FROM prospects_entreprises p
    WHERE ($2 = '' OR p.nom_entreprise ILIKE '%'||$2||'%' OR p.email_principal ILIKE '%'||$2||'%' OR p.localisation ILIKE '%'||$2||'%' OR p.segment_activite ILIKE '%'||$2||'%')
      AND ($3 = '' OR p.statut_abonnement = $3)
      AND (NOT $4::boolean OR NOT p.email_invalide)
      AND (NOT $5::boolean OR p.statut_abonnement NOT IN ('desabonne','plaint','rebond'))
      AND (NOT $6::boolean OR COALESCE(trim(p.email_principal), '') <> '')
    ON CONFLICT (id_campagne, id_prospect) DO NOTHING`,
    [num(f, "id_campagne"), txt(f, "q"), statut, coche(f, "sans_invalides"), coche(f, "sans_refus"), coche(f, "avec_email")]);
  retour(f, `${pluriel(rowCount ?? 0, "prospect")} ajouté${(rowCount ?? 0) > 1 ? "s" : ""} (les doublons sont ignorés).`);
}
export async function ajouterDestinatairesTemplates(f: FormData) {
  await garde();
  // Chaque template de la campagne -> son prospect (token de désabonnement dans le HTML) -> ligne de liaison avec le template.
  const { rowCount } = await pool.query(`INSERT INTO campagne_prospects (id_campagne, id_prospect, id_email_contenu, statut_envoi, date_envoi)
    SELECT DISTINCT ON (p.id) c.id_campagne, p.id, c.id, CASE WHEN c.sent_email THEN 'envoye' ELSE 'en_attente' END, c.date_sent_email
    FROM email_contenus c ${JOIN_TOKEN}
    WHERE c.id_campagne = $1 AND p.id IS NOT NULL ORDER BY p.id, c.created_at DESC NULLS LAST
    ON CONFLICT (id_campagne, id_prospect) DO UPDATE SET
      id_email_contenu = COALESCE(campagne_prospects.id_email_contenu, EXCLUDED.id_email_contenu),
      statut_envoi = CASE WHEN campagne_prospects.statut_envoi = 'en_attente' THEN EXCLUDED.statut_envoi ELSE campagne_prospects.statut_envoi END,
      date_envoi = COALESCE(campagne_prospects.date_envoi, EXCLUDED.date_envoi)`,
    [num(f, "id_campagne")]);
  retour(f, `${pluriel(rowCount ?? 0, "destinataire")} relié${(rowCount ?? 0) > 1 ? "s" : ""} à partir des templates.`);
}
export async function changerStatutEnvoi(f: FormData) {
  await garde();
  const s = txt(f, "statut_envoi");
  if (!(STATUTS_ENVOI as readonly string[]).includes(s)) throw new Error("Statut d’envoi invalide");
  await pool.query(`UPDATE campagne_prospects SET statut_envoi=$3::varchar,
    date_envoi = CASE WHEN $3::varchar IN ('envoye','ouvert','clique') THEN COALESCE(date_envoi, now()) ELSE date_envoi END
    WHERE id_campagne=$1 AND id_prospect=$2`, [num(f, "id_campagne"), num(f, "id_prospect"), s]);
  retour(f, "Statut d’envoi mis à jour.");
}
export async function retirerProspect(f: FormData) {
  await garde();
  await pool.query("DELETE FROM campagne_prospects WHERE id_campagne=$1 AND id_prospect=$2", [num(f, "id_campagne"), num(f, "id_prospect")]);
  retour(f, "Prospect retiré de la campagne.");
}
export async function viderProspects(f: FormData) {
  await garde();
  const { rowCount } = await pool.query("DELETE FROM campagne_prospects WHERE id_campagne=$1", [num(f, "id_campagne")]);
  retour(f, `${pluriel(rowCount ?? 0, "prospect")} retiré${(rowCount ?? 0) > 1 ? "s" : ""} de la campagne.`);
}
