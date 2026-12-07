import Link from "next/link";
import { pool, STATUTS } from "@/lib/db";
import { supprimer, deconnexion } from "./actions";
export const dynamic = "force-dynamic";
const TAILLE = 50;
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ q?: string; statut?: string; page?: string }> }) {
  const { q = "", statut = "", page = "1" } = await searchParams;
  const p = Math.max(1, Number(page) || 1);
  const where = `WHERE ($1 = '' OR nom_entreprise ILIKE '%'||$1||'%' OR email_principal ILIKE '%'||$1||'%' OR localisation ILIKE '%'||$1||'%') AND ($2 = '' OR statut_abonnement = $2)`;
  const [liste, total, stats] = await Promise.all([
    pool.query(`SELECT id, nom_entreprise, email_principal, telephone_principal, localisation, statut_abonnement, email_invalide, date_mise_a_jour FROM prospects_entreprises ${where} ORDER BY date_mise_a_jour DESC LIMIT ${TAILLE} OFFSET $3`, [q, statut, (p - 1) * TAILLE]),
    pool.query(`SELECT count(*)::int n FROM prospects_entreprises ${where}`, [q, statut]),
    pool.query(`SELECT statut_abonnement s, count(*)::int n FROM prospects_entreprises GROUP BY 1`),
  ]);
  const n = (s: string) => stats.rows.find(r => r.s === s)?.n ?? 0;
  const pages = Math.max(1, Math.ceil(total.rows[0].n / TAILLE));
  const lien = (np: number) => `/dashboard?${new URLSearchParams({ q, statut, page: String(np) })}`;
  return <main className="mx-auto max-w-7xl p-4 md:p-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Prospects</h1>
      <div className="flex gap-2"><Link href="/dashboard/nouveau" className="btn">Ajouter un prospect</Link>
        <form action={deconnexion}><button className="btn-ghost">Se déconnecter</button></form></div>
    </header>
    <section className="mb-6 flex flex-wrap gap-x-8 gap-y-2 border-y border-line py-3 text-sm">
      {STATUTS.map(s => <Link key={s} href={`/dashboard?statut=${s}`} className="hover:underline"><b className="mr-1 text-lg">{n(s)}</b>{s.replace("_", " ")}</Link>)}
    </section>
    <form className="mb-4 flex flex-wrap gap-2">
      <input name="q" defaultValue={q} placeholder="Rechercher un nom, un email, une ville" className="input max-w-md" />
      <select name="statut" defaultValue={statut} className="input w-auto"><option value="">Tous les statuts</option>{STATUTS.map(s => <option key={s}>{s}</option>)}</select>
      <button className="btn-ghost">Filtrer</button>
    </form>
    <div className="overflow-x-auto rounded-lg border border-line bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-paper"><tr>{["Entreprise", "Email", "Téléphone", "Localisation", "Statut", ""].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{liste.rows.map(r => <tr key={r.id} className="border-b border-line last:border-0">
          <td className="p-3 font-semibold">{r.nom_entreprise}</td>
          <td className={`p-3 ${r.email_invalide ? "text-danger line-through" : ""}`}>{r.email_principal ?? "—"}</td>
          <td className="p-3">{r.telephone_principal ?? "—"}</td><td className="p-3">{r.localisation ?? "—"}</td>
          <td className="p-3"><span className={`rounded px-2 py-0.5 text-xs font-semibold ${r.statut_abonnement === "abonne" ? "bg-brand/10 text-brand" : r.statut_abonnement === "non_abonne" ? "bg-paper" : "bg-danger/10 text-danger"}`}>{r.statut_abonnement}</span></td>
          <td className="flex gap-3 p-3"><Link href={`/dashboard/${r.id}`} className="text-brand underline">Modifier</Link>
            <form action={supprimer}><input type="hidden" name="id" value={r.id} /><button className="text-danger underline">Supprimer</button></form></td>
        </tr>)}
        {!liste.rows.length && <tr><td colSpan={6} className="p-6 text-center">Aucun prospect ne correspond. Modifiez la recherche ou ajoutez-en un.</td></tr>}</tbody>
      </table>
    </div>
    <nav className="mt-4 flex items-center gap-3 text-sm">
      {p > 1 && <Link href={lien(p - 1)} className="btn-ghost">Précédent</Link>}
      <span>Page {p} sur {pages} ({total.rows[0].n} prospects)</span>
      {p < pages && <Link href={lien(p + 1)} className="btn-ghost">Suivant</Link>}
    </nav>
  </main>;
}
