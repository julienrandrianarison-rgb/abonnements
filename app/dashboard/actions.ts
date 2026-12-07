"use server";
import { pool } from "@/lib/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { verifierSession } from "@/lib/auth";
const CHAMPS = ["nom_entreprise","email_principal","telephone_principal","localisation","site_web","segment_activite","zone_geographique","statut_abonnement","notes_prospection"];
async function garde() { if (!(await verifierSession((await cookies()).get("session")?.value))) redirect("/login"); }
export async function enregistrer(f: FormData) {
  await garde();
  const id = f.get("id"); const v = CHAMPS.map(c => (String(f.get(c) ?? "").trim() || null));
  const inv = f.get("email_invalide") === "on";
  const sync = `est_abonne = (statut_abonnement='abonne'),
    date_abonnement = CASE WHEN statut_abonnement='abonne' THEN COALESCE(date_abonnement, now()) ELSE date_abonnement END,
    date_desabonnement = CASE WHEN statut_abonnement='desabonne' THEN COALESCE(date_desabonnement, now()) ELSE date_desabonnement END`;
  if (id) {
    const { rows } = await pool.query(`UPDATE prospects_entreprises SET ${CHAMPS.map((c, i) => `${c}=$${i + 1}`).join(",")}, email_invalide=$10, date_mise_a_jour=now() WHERE id=$11 RETURNING id`, [...v, inv, id]);
    await pool.query(`UPDATE prospects_entreprises SET ${sync} WHERE id=$1`, [rows[0].id]);
  } else {
    const { rows } = await pool.query(`INSERT INTO prospects_entreprises (${CHAMPS.join(",")}, email_invalide, source_inscription, token_desabonnement) VALUES (${CHAMPS.map((_, i) => `$${i + 1}`).join(",")}, $10, 'manuel', $11) RETURNING id`, [...v, inv, randomBytes(32).toString("hex")]);
    await pool.query(`UPDATE prospects_entreprises SET ${sync} WHERE id=$1`, [rows[0].id]);
  }
  revalidatePath("/dashboard"); redirect("/dashboard");
}
export async function supprimer(f: FormData) {
  await garde(); await pool.query("DELETE FROM prospects_entreprises WHERE id=$1", [f.get("id")]); revalidatePath("/dashboard");
}
export async function deconnexion() { (await cookies()).delete("session"); redirect("/login"); }
