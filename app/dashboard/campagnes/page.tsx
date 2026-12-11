import Link from "next/link";
import { pool, STATUTS_CAMPAGNE } from "@/lib/db";
import { libelle } from "@/lib/ui";
import Badge from "@/components/Badge";
import BoutonConfirmer from "@/components/BoutonConfirmer";
import { supprimerCampagne } from "./actions";
export const dynamic = "force-dynamic";
const periode = (d?: Date | null, f?: Date | null) => !d && !f ? "Sans dates" : `${d?.toLocaleDateString("fr-FR") ?? "…"} → ${f?.toLocaleDateString("fr-FR") ?? "…"}`;
export default async function Campagnes({ searchParams }: { searchParams: Promise<{ q?: string; statut?: string; msg?: string }> }) {
  const { q = "", statut = "", msg } = await searchParams;
  const [liste, stats] = await Promise.all([
    pool.query(`SELECT m.id, m.nom, m.description, m.statut, m.date_debut, m.date_fin, m.updated_at,
        (SELECT count(*)::int FROM email_contenus e WHERE e.id_campagne = m.id) nb_templates,
        (SELECT count(*)::int FROM campagne_prospects cp WHERE cp.id_campagne = m.id) nb_prospects,
        (SELECT count(*)::int FROM campagne_prospects cp WHERE cp.id_campagne = m.id AND cp.statut_envoi IN ('envoye','ouvert','clique')) nb_envoyes
      FROM campagne_mailing m
      WHERE ($1 = '' OR m.nom ILIKE '%'||$1||'%' OR m.description ILIKE '%'||$1||'%') AND ($2 = '' OR m.statut = $2)
      ORDER BY m.updated_at DESC LIMIT 200`, [q, statut]),
    pool.query(`SELECT statut s, count(*)::int n FROM campagne_mailing GROUP BY 1`),
  ]);
  const n = (s: string) => stats.rows.find(r => r.s === s)?.n ?? 0;
  const supprimer = (id: number, cls: string) => <form action={supprimerCampagne}><input type="hidden" name="id_campagne" value={id} />
    <BoutonConfirmer message="Supprimer cette campagne ? Ses templates sont conservés (sans campagne) et la liste de ses prospects est effacée." className={cls}>Supprimer</BoutonConfirmer></form>;
  return <main className="w-full px-4 py-6 md:px-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl md:text-4xl">Campagnes</h1>
      <Link href="/dashboard/campagnes/nouvelle" className="btn">Nouvelle campagne</Link>
    </header>
    {msg && <p role="status" className="mb-4 rounded-xl border border-brand/40 bg-brand/10 px-4 py-2 text-sm">{msg}</p>}
    <section className="mb-6 flex flex-wrap gap-x-6 gap-y-2 border-y border-line py-3 text-sm">
      {STATUTS_CAMPAGNE.map(s => <Link key={s} href={`/dashboard/campagnes?statut=${s}`} className="hover:underline"><b className="mr-1 text-lg">{n(s)}</b>{libelle(s)}</Link>)}
    </section>
    <form className="mb-4 flex flex-wrap gap-2">
      <input name="q" defaultValue={q} placeholder="Rechercher une campagne" className="input flex-1 basis-60 sm:max-w-md" />
      <select name="statut" defaultValue={statut} className="input w-auto flex-1 sm:flex-none"><option value="">Tous les statuts</option>{STATUTS_CAMPAGNE.map(s => <option key={s} value={s}>{libelle(s)}</option>)}</select>
      <button className="btn-ghost">Filtrer</button>
    </form>

    {/* Mobile : cartes */}
    <ul className="space-y-3 md:hidden">{liste.rows.map(c => <li key={c.id} className="carte p-4">
      <div className="flex items-start justify-between gap-3"><Link href={`/dashboard/campagnes/${c.id}`} className="min-w-0 break-words font-semibold">{c.nom}</Link><Badge s={c.statut} /></div>
      <p className="mt-1 text-xs text-muted">{periode(c.date_debut, c.date_fin)}</p>
      <p className="mt-2 text-sm">{c.nb_templates} templates · {c.nb_envoyes}/{c.nb_prospects} prospects envoyés</p>
      <div className="mt-3 flex gap-4 text-sm"><Link href={`/dashboard/campagnes/${c.id}`} className="text-brand underline">Gérer</Link>{supprimer(c.id, "text-danger underline")}</div>
    </li>)}</ul>

    {/* Bureau : tableau */}
    <div className="carte hidden overflow-x-auto md:block">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-paper"><tr>{["Campagne", "Statut", "Période", "Templates", "Prospects envoyés", "Modifiée le", ""].map(h => <th key={h} className="whitespace-nowrap p-3">{h}</th>)}</tr></thead>
        <tbody>{liste.rows.map(c => <tr key={c.id} className="border-b border-line align-top last:border-0">
          <td className="p-3"><Link href={`/dashboard/campagnes/${c.id}`} className="font-semibold hover:text-brand">{c.nom}</Link>{c.description && <p className="line-clamp-1 max-w-md text-xs text-muted">{c.description}</p>}</td>
          <td className="p-3"><Badge s={c.statut} /></td>
          <td className="whitespace-nowrap p-3">{periode(c.date_debut, c.date_fin)}</td>
          <td className="p-3">{c.nb_templates}</td>
          <td className="p-3">{c.nb_envoyes} / {c.nb_prospects}</td>
          <td className="whitespace-nowrap p-3">{c.updated_at?.toLocaleDateString("fr-FR")}</td>
          <td className="p-3"><div className="flex gap-3"><Link href={`/dashboard/campagnes/${c.id}`} className="text-brand underline">Gérer</Link>{supprimer(c.id, "text-danger underline")}</div></td>
        </tr>)}</tbody>
      </table>
    </div>
    {!liste.rows.length && <p className="carte mt-3 p-6 text-center text-sm">Aucune campagne ne correspond. <Link href="/dashboard/campagnes/nouvelle" className="text-brand underline">Créez la première</Link>.</p>}
  </main>;
}
