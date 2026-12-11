import Link from "next/link";
import { notFound } from "next/navigation";
import { pool, STATUTS, STATUTS_CAMPAGNE, STATUTS_ENVOI, JOIN_TOKEN, versInputDate } from "@/lib/db";
import { libelle } from "@/lib/ui";
import Badge from "@/components/Badge";
import BoutonConfirmer from "@/components/BoutonConfirmer";
import * as A from "../actions";
export const dynamic = "force-dynamic";
const TAILLE = 50;
const ERREURS: Record<string, string> = { nom: "Donnez un nom à la campagne.", dates: "La date de fin doit être après la date de début." };
const Cache = ({ v }: { v: Record<string, string | number> }) => <>{Object.entries(v).map(([k, x]) => <input key={k} type="hidden" name={k} value={x} />)}</>;

export default async function Campagne({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string; e?: string; pq?: string; pp?: string }> }) {
  const { id } = await params;
  const { msg, e, pq = "", pp = "1" } = await searchParams;
  const nouvelle = id === "nouvelle";
  if (!nouvelle && !/^\d+$/.test(id)) notFound();
  let camp: Record<string, any> = { statut: "brouillon" };
  if (!nouvelle) { camp = (await pool.query("SELECT * FROM campagne_mailing WHERE id=$1", [id])).rows[0]; if (!camp) notFound(); }

  const entete = <>
    <Link href="/dashboard/campagnes" className="text-sm text-brand underline">Retour aux campagnes</Link>
    {msg && <p role="status" className="mt-4 rounded-xl border border-brand/40 bg-brand/10 px-4 py-2 text-sm">{msg}</p>}
    {e && ERREURS[e] && <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger">{ERREURS[e]}</p>}
  </>;
  const formulaire = <form action={A.enregistrerCampagne} className="carte space-y-4 p-4 md:p-6">
    {camp.id && <input type="hidden" name="id" value={camp.id} />}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="sm:col-span-2"><label htmlFor="nom">Nom de la campagne</label><input id="nom" name="nom" required defaultValue={camp.nom ?? ""} className="input" /></div>
      <div className="sm:col-span-2 xl:col-span-2"><label htmlFor="statut">Statut</label><select id="statut" name="statut" defaultValue={camp.statut} className="input">{STATUTS_CAMPAGNE.map(s => <option key={s} value={s}>{libelle(s)}</option>)}</select></div>
      <div className="sm:col-span-1 xl:col-span-2"><label htmlFor="dd">Date de début</label><input id="dd" type="datetime-local" name="date_debut" defaultValue={versInputDate(camp.date_debut)} className="input" /></div>
      <div className="sm:col-span-1 xl:col-span-2"><label htmlFor="df">Date de fin</label><input id="df" type="datetime-local" name="date_fin" defaultValue={versInputDate(camp.date_fin)} className="input" /></div>
    </div>
    <div><label htmlFor="desc">Description</label><textarea id="desc" name="description" rows={3} defaultValue={camp.description ?? ""} className="input" /></div>
    <button className="btn w-full sm:w-auto">{camp.id ? "Enregistrer la campagne" : "Créer la campagne"}</button>
  </form>;

  if (nouvelle) return <main className="w-full px-4 py-6 md:px-8">{entete}<h1 className="my-4 text-3xl md:text-4xl">Nouvelle campagne</h1>{formulaire}</main>;

  const p = Math.max(1, Number(pp) || 1);
  const whereP = `cp.id_campagne = $1 AND ($2 = '' OR p.nom_entreprise ILIKE '%'||$2||'%' OR p.email_principal ILIKE '%'||$2||'%' OR p.localisation ILIKE '%'||$2||'%')`;
  const [tpl, autres, sansCampagne, stats, prosp, totalP] = await Promise.all([
    pool.query(`SELECT c.id, c.email_id, c.titre_brut, c.created_at, c.sent_email, c.date_sent_email, p.nom_entreprise FROM email_contenus c ${JOIN_TOKEN} WHERE c.id_campagne = $1 ORDER BY c.created_at DESC NULLS LAST`, [id]),
    pool.query(`SELECT c.id, c.email_id, c.titre_brut, m.nom campagne FROM email_contenus c LEFT JOIN campagne_mailing m ON m.id = c.id_campagne
      WHERE c.id_campagne IS DISTINCT FROM $1 ORDER BY (c.id_campagne IS NULL) DESC, c.created_at DESC NULLS LAST LIMIT 500`, [id]),
    pool.query(`SELECT count(*)::int n FROM email_contenus WHERE id_campagne IS NULL`),
    pool.query(`SELECT statut_envoi s, count(*)::int n FROM campagne_prospects WHERE id_campagne = $1 GROUP BY 1`, [id]),
    pool.query(`SELECT p.id, p.nom_entreprise, p.email_principal, p.statut_abonnement, p.email_invalide, cp.statut_envoi, cp.date_envoi, cp.id_email_contenu, e.titre_brut
      FROM campagne_prospects cp JOIN prospects_entreprises p ON p.id = cp.id_prospect LEFT JOIN email_contenus e ON e.id = cp.id_email_contenu
      WHERE ${whereP} ORDER BY cp.date_ajout DESC, p.nom_entreprise LIMIT ${TAILLE} OFFSET $3`, [id, pq, (p - 1) * TAILLE]),
    pool.query(`SELECT count(*)::int n FROM campagne_prospects cp JOIN prospects_entreprises p ON p.id = cp.id_prospect WHERE ${whereP}`, [id, pq]),
  ]);
  const n = (s: string) => stats.rows.find(r => r.s === s)?.n ?? 0;
  const total = stats.rows.reduce((a, r) => a + r.n, 0);
  const pages = Math.max(1, Math.ceil(totalP.rows[0].n / TAILLE));
  const ici = `/dashboard/campagnes/${id}`;
  const retourP = `${ici}?${new URLSearchParams({ pq, pp: String(p) })}`;
  const lien = (np: number) => `${ici}?${new URLSearchParams({ pq, pp: String(np) })}#prospects`;
  const base = { id_campagne: camp.id, retour: ici };

  const statutEnvoi = (r: any) => <form action={A.changerStatutEnvoi} className="flex items-center gap-1">
    <Cache v={{ ...base, retour: retourP, id_prospect: r.id }} />
    <select name="statut_envoi" defaultValue={r.statut_envoi} aria-label={`Statut d’envoi pour ${r.nom_entreprise}`} className="input w-auto py-1 text-sm">{STATUTS_ENVOI.map(s => <option key={s} value={s}>{libelle(s)}</option>)}</select>
    <button className="btn-ghost px-3 py-1 text-xs">OK</button></form>;
  const retirer = (r: any) => <form action={A.retirerProspect}><Cache v={{ ...base, retour: retourP, id_prospect: r.id }} /><button className="text-danger underline">Retirer</button></form>;

  return <main className="w-full px-4 py-6 md:px-8">
    {entete}
    <header className="my-4 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h1 className="text-3xl md:text-4xl">{camp.nom}</h1><p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted"><Badge s={camp.statut} />Campagne n° {camp.id} · créée le {camp.created_at?.toLocaleDateString("fr-FR")}</p></div>
      <div className="flex flex-wrap gap-2">
        <form action={A.dupliquerCampagne}><Cache v={base} /><button className="btn-ghost text-sm">Dupliquer</button></form>
        <form action={A.supprimerCampagne}><Cache v={base} /><BoutonConfirmer message="Supprimer cette campagne ? Ses templates sont conservés (sans campagne) et la liste de ses prospects est effacée." className="btn-ghost border-danger/50 text-sm text-danger">Supprimer</BoutonConfirmer></form>
      </div>
    </header>

    <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line text-sm sm:grid-cols-3 lg:grid-cols-6">
      {([["Templates", tpl.rowCount ?? 0], ["Prospects", total], ["En attente", n("en_attente")], ["Envoyés", n("envoye") + n("ouvert") + n("clique")], ["Ouverts", n("ouvert") + n("clique")], ["Erreurs", n("erreur")]] as const).map(([l, v]) =>
        <div key={l} className="bg-card p-3"><dt className="text-muted">{l}</dt><dd className="text-2xl font-semibold">{v}</dd></div>)}
    </dl>

    <details className="mb-6" open={!!e}><summary className="mb-3 cursor-pointer text-sm font-semibold text-brand">Modifier les informations de la campagne</summary>{formulaire}</details>
    {camp.description && <p className="-mt-3 mb-6 max-w-3xl whitespace-pre-line text-sm text-muted">{camp.description}</p>}

    {/* ---------- Templates ---------- */}
    <section id="templates" className="carte mb-6 p-4 md:p-6">
      <h2 className="text-xl font-semibold">Templates de la campagne</h2>
      <p className="mt-1 text-sm text-muted">Un template (email_contenus) appartient à une seule campagne via id_campagne.</p>
      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end">
        <form action={A.lierTemplate} className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-end">
          <Cache v={base} />
          <div className="min-w-0 flex-1"><label htmlFor="tpl">Ajouter un template</label>
            <select id="tpl" name="id_template" required defaultValue="" className="input"><option value="" disabled>Choisir un template…</option>
              {autres.rows.map(t => <option key={t.id} value={t.id}>{`n° ${t.id} — ${t.titre_brut || "(sans titre)"}${t.campagne ? ` (déplacé depuis « ${t.campagne} »)` : ""}`}</option>)}</select></div>
          <button className="btn shrink-0">Rattacher</button>
        </form>
        <form action={A.lierTousTemplates}><Cache v={base} /><button disabled={!sansCampagne.rows[0].n} className="btn-ghost w-full disabled:opacity-40 lg:w-auto">Rattacher les {sansCampagne.rows[0].n} templates sans campagne</button></form>
      </div>
      <ul className="mt-4 divide-y divide-line border-t border-line">{tpl.rows.map(t => <li key={t.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><Link href={`/dashboard/emails?id=${t.id}&campagne=${camp.id}`} className="block break-words font-semibold hover:text-brand">{t.titre_brut || "(sans titre)"}</Link>
          <span className="block text-xs text-muted">n° {t.id} · email_id {t.email_id} · {t.nom_entreprise ?? "destinataire inconnu"} · {t.sent_email ? `envoyé le ${t.date_sent_email?.toLocaleDateString("fr-FR") ?? "?"}` : "non envoyé"}</span></div>
        <div className="flex shrink-0 gap-4 text-sm"><Link href={`/dashboard/emails?id=${t.id}&campagne=${camp.id}`} className="text-brand underline">Aperçu</Link>
          <form action={A.retirerTemplate}><Cache v={{ ...base, id_template: t.id }} /><button className="text-danger underline">Retirer</button></form></div>
      </li>)}
        {!tpl.rows.length && <li className="py-4 text-sm text-muted">Aucun template. Choisissez-en un ci-dessus ou rattachez tous ceux qui n’ont pas de campagne.</li>}</ul>
    </section>

    {/* ---------- Prospects ---------- */}
    <section id="prospects" className="carte p-4 md:p-6">
      <h2 className="text-xl font-semibold">Prospects de la campagne</h2>
      <p className="mt-1 text-sm text-muted">Liaison plusieurs-à-plusieurs via la table campagne_prospects.</p>

      <details className="mt-4 rounded-xl border border-line p-3 md:p-4" open={!total}>
        <summary className="cursor-pointer text-sm font-semibold">Ajouter des prospects</summary>
        <form action={A.ajouterProspects} className="mt-3 space-y-3">
          <Cache v={base} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label htmlFor="aq">Recherche (nom, email, ville, secteur)</label><input id="aq" name="q" placeholder="Vide = tous les prospects" className="input" /></div>
            <div><label htmlFor="as">Statut d’abonnement</label><select id="as" name="statut" defaultValue="" className="input"><option value="">Tous</option>{STATUTS.map(s => <option key={s} value={s}>{libelle(s)}</option>)}</select></div>
          </div>
          <div className="flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6">
            {([["avec_email", "Avec un email principal"], ["sans_invalides", "Exclure les emails invalides"], ["sans_refus", "Exclure désabonnés, plaintes et rebonds"]] as const).map(([k, l]) =>
              <p key={k} className="flex items-center gap-2"><input type="checkbox" id={k} name={k} defaultChecked /><label htmlFor={k} className="m-0 font-normal">{l}</label></p>)}
          </div>
          <button className="btn w-full sm:w-auto">Ajouter les prospects correspondants</button>
        </form>
        <form action={A.ajouterDestinatairesTemplates} className="mt-3 flex flex-col gap-2 border-t border-line pt-3 text-sm sm:flex-row sm:items-center">
          <Cache v={base} /><button className="btn-ghost text-sm">Ajouter les destinataires des templates</button>
          <span className="text-muted">Retrouvés grâce au token de désabonnement présent dans chaque template rattaché.</span>
        </form>
      </details>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <form action={`${ici}#prospects`} className="flex min-w-0 flex-1 basis-64 gap-2"><input name="pq" defaultValue={pq} placeholder="Filtrer la liste" className="input min-w-0 flex-1" /><button className="btn-ghost">Filtrer</button></form>
        {total > 0 && <form action={A.viderProspects}><Cache v={base} /><BoutonConfirmer message={`Retirer les ${total} prospects de cette campagne ?`} className="btn-ghost text-sm text-danger">Vider la liste</BoutonConfirmer></form>}
      </div>

      <ul className="mt-4 space-y-3 md:hidden">{prosp.rows.map(r => <li key={r.id} className="rounded-xl border border-line p-3">
        <div className="flex items-start justify-between gap-2"><Link href={`/dashboard/${r.id}`} className="min-w-0 break-words font-semibold">{r.nom_entreprise}</Link><Badge s={r.statut_abonnement} /></div>
        <p className={`mt-1 break-all text-sm ${r.email_invalide ? "text-danger line-through" : "text-muted"}`}>{r.email_principal ?? "sans email"}</p>
        {r.titre_brut && <p className="mt-1 truncate text-xs text-muted">Template : {r.titre_brut}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">{statutEnvoi(r)}{retirer(r)}</div>
      </li>)}</ul>

      <div className="mt-4 hidden overflow-x-auto rounded-xl border border-line md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-paper"><tr>{["Entreprise", "Email", "Abonnement", "Template", "Envoi", ""].map(h => <th key={h} className="whitespace-nowrap p-3">{h}</th>)}</tr></thead>
          <tbody>{prosp.rows.map(r => <tr key={r.id} className="border-b border-line last:border-0">
            <td className="p-3 font-semibold"><Link href={`/dashboard/${r.id}`} className="hover:text-brand">{r.nom_entreprise}</Link></td>
            <td className={`max-w-[16rem] break-all p-3 ${r.email_invalide ? "text-danger line-through" : ""}`}>{r.email_principal ?? "—"}</td>
            <td className="p-3"><Badge s={r.statut_abonnement} /></td>
            <td className="max-w-[14rem] p-3">{r.id_email_contenu ? <Link href={`/dashboard/emails?id=${r.id_email_contenu}`} className="line-clamp-2 text-brand underline">{r.titre_brut || `n° ${r.id_email_contenu}`}</Link> : <span className="text-muted">—</span>}</td>
            <td className="p-3">{statutEnvoi(r)}</td>
            <td className="p-3">{retirer(r)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {!prosp.rows.length && <p className="mt-4 text-sm text-muted">{pq ? "Aucun prospect de la campagne ne correspond à ce filtre." : "Aucun prospect. Ouvrez « Ajouter des prospects » pour en sélectionner."}</p>}
      {pages > 1 && <nav className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        {p > 1 && <Link href={lien(p - 1)} className="btn-ghost">Précédent</Link>}<span>Page {p} sur {pages} ({totalP.rows[0].n} prospects)</span>{p < pages && <Link href={lien(p + 1)} className="btn-ghost">Suivant</Link>}</nav>}
    </section>
  </main>;
}
