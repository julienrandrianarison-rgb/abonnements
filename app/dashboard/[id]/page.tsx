import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { pool, STATUTS } from "@/lib/db";
import { enregistrer } from "../actions";
import Badge from "@/components/Badge";
import { libelle } from "@/lib/ui";
export const dynamic = "force-dynamic";
const F: [string, string][] = [["nom_entreprise", "Nom de l’entreprise"], ["email_principal", "Email principal"], ["telephone_principal", "Téléphone principal"], ["localisation", "Localisation"], ["site_web", "Site web"], ["segment_activite", "Secteur d’activité"], ["zone_geographique", "Zone géographique"]];
export default async function Edition({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let r: Record<string, any> = { statut_abonnement: "non_abonne" };
  if (id !== "nouveau") { const q = await pool.query("SELECT * FROM prospects_entreprises WHERE id=$1", [id]); if (!q.rows[0]) notFound(); r = q.rows[0]; }
  const campagnes = r.id ? (await pool.query(`SELECT m.id, m.nom, m.statut, cp.statut_envoi FROM campagne_prospects cp JOIN campagne_mailing m ON m.id = cp.id_campagne WHERE cp.id_prospect = $1 ORDER BY cp.date_ajout DESC`, [r.id])).rows : [];
  const h = await headers();
  const lienDesabo = r.token_desabonnement && `https://${h.get("host")}/desabonnement?token=${r.token_desabonnement}`;
  return <main className="w-full px-4 py-6 md:px-8">
    <Link href="/dashboard" className="text-sm text-brand underline">Retour à la liste</Link>
    <h1 className="my-4 text-3xl md:text-4xl">{r.id ? r.nom_entreprise : "Nouveau prospect"}</h1>
    <form action={enregistrer} className="carte space-y-4 p-4 md:p-6">
      {r.id && <input type="hidden" name="id" value={r.id} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{F.map(([n, l]) => <div key={n}><label>{l}</label><input name={n} defaultValue={r[n] ?? ""} required={n === "nom_entreprise"} className="input" /></div>)}
        <div><label>Statut</label><select name="statut_abonnement" defaultValue={r.statut_abonnement} className="input">{STATUTS.map(s => <option key={s} value={s}>{libelle(s)}</option>)}</select></div></div>
      <div><label>Notes</label><textarea name="notes_prospection" defaultValue={r.notes_prospection ?? ""} rows={3} className="input" /></div>
      <p className="flex items-center gap-2 text-sm"><input type="checkbox" name="email_invalide" id="inv" defaultChecked={r.email_invalide} /><label htmlFor="inv" className="m-0">Email invalide</label></p>
      {r.id && <dl className="grid gap-x-4 gap-y-1 border-t border-line pt-4 text-sm sm:grid-cols-[max-content_1fr] sm:gap-y-2 [&_dt]:text-muted [&_dd]:mb-2 sm:[&_dd]:mb-0">
        <dt>Abonné le</dt><dd>{r.date_abonnement?.toLocaleString("fr-FR") ?? "—"}</dd>
        <dt>Désabonné le</dt><dd>{r.date_desabonnement?.toLocaleString("fr-FR") ?? "—"}</dd>
        <dt>Motif</dt><dd>{r.motif_desabonnement ?? "—"}</dd>
        <dt>Emails envoyés / ouverts / clics</dt><dd>{r.nb_emails_envoyes} / {r.nb_emails_ouverts} / {r.nb_clics}</dd>
        <dt>Lien de désabonnement</dt><dd className="break-all text-xs">{lienDesabo ?? "—"}</dd></dl>}
      <button className="btn w-full sm:w-auto">Enregistrer</button>
    </form>
    {r.id && <section className="carte mt-6 p-4 md:p-6"><h2 className="text-xl font-semibold">Campagnes</h2>
      {campagnes.length ? <ul className="mt-3 divide-y divide-line">{campagnes.map(c => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
        <Link href={`/dashboard/campagnes/${c.id}`} className="min-w-0 break-words text-brand underline">{c.nom}</Link><span className="flex gap-2"><Badge s={c.statut} /><Badge s={c.statut_envoi} /></span></li>)}</ul>
        : <p className="mt-2 text-sm text-muted">Ce prospect n’est dans aucune campagne. Ajoutez-le depuis la page d’une campagne.</p>}</section>}
  </main>;
}
