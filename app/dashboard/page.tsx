import Link from "next/link";
import { pool, STATUTS } from "@/lib/db";
import { supprimer } from "./actions";
import Badge from "@/components/Badge";
import BoutonConfirmer from "@/components/BoutonConfirmer";
import { libelle } from "@/lib/ui";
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
  return <main className="w-full px-4 py-6 md:px-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl md:text-4xl">Prospects</h1>
      <div className="flex gap-2"><Link href="/dashboard/nouveau" className="btn">Ajouter un prospect</Link></div>
    </header>
    <section className="mb-6 flex flex-wrap gap-x-8 gap-y-2 border-y border-line py-3 text-sm">
      {STATUTS.map(s => <Link key={s} href={`/dashboard?statut=${s}`} className="hover:underline"><b className="mr-1 text-lg">{n(s)}</b>{libelle(s)}</Link>)}
    </section>
    <form className="mb-4 flex flex-wrap gap-2">
      <input name="q" defaultValue={q} placeholder="Rechercher un nom, un email, une ville" className="input flex-1 basis-60 sm:max-w-md" />
      <select name="statut" defaultValue={statut} className="input w-auto flex-1 sm:flex-none"><option value="">Tous les statuts</option>{STATUTS.map(s => <option key={s} value={s}>{libelle(s)}</option>)}</select>
      <button className="btn-ghost">Filtrer</button>
    </form>
    {/* Mobile : cartes */}
    <ul className="space-y-3 md:hidden">{liste.rows.map(r => <li key={r.id} className="carte p-4">
      <div className="flex items-start justify-between gap-3"><Link href={`/dashboard/${r.id}`} className="min-w-0 break-words font-semibold">{r.nom_entreprise}</Link><Badge s={r.statut_abonnement} /></div>
      <p className={`mt-1 break-all text-sm ${r.email_invalide ? "text-danger line-through" : "text-muted"}`}>{r.email_principal ?? "sans email"}</p>
      <p className="text-sm text-muted">{[r.telephone_principal, r.localisation].filter(Boolean).join(" · ") || "—"}</p>
      <div className="mt-3 flex gap-4 text-sm"><Link href={`/dashboard/${r.id}`} className="text-brand underline">Modifier</Link>
        <form action={supprimer}><input type="hidden" name="id" value={r.id} /><BoutonConfirmer message={`Supprimer ${r.nom_entreprise} ?`} className="text-danger underline">Supprimer</BoutonConfirmer></form></div>
    </li>)}
      {!liste.rows.length && <li className="carte p-6 text-center text-sm">Aucun prospect ne correspond. Modifiez la recherche ou ajoutez-en un.</li>}</ul>

    {/* Bureau : tableau */}
    <div className="carte hidden overflow-x-auto md:block">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-paper"><tr>{["Entreprise", "Email", "Téléphone", "Localisation", "Statut", ""].map(h => <th key={h} className="whitespace-nowrap p-3">{h}</th>)}</tr></thead>
        <tbody>{liste.rows.map(r => <tr key={r.id} className="border-b border-line last:border-0">
          <td className="p-3 font-semibold">{r.nom_entreprise}</td>
          <td className={`max-w-[16rem] break-all p-3 ${r.email_invalide ? "text-danger line-through" : ""}`}>{r.email_principal ?? "—"}</td>
          <td className="whitespace-nowrap p-3">{r.telephone_principal ?? "—"}</td><td className="p-3">{r.localisation ?? "—"}</td>
          <td className="p-3"><Badge s={r.statut_abonnement} /></td>
          <td className="p-3"><div className="flex gap-3"><Link href={`/dashboard/${r.id}`} className="text-brand underline">Modifier</Link>
            <form action={supprimer}><input type="hidden" name="id" value={r.id} /><BoutonConfirmer message={`Supprimer ${r.nom_entreprise} ?`} className="text-danger underline">Supprimer</BoutonConfirmer></form></div></td>
        </tr>)}
        {!liste.rows.length && <tr><td colSpan={6} className="p-6 text-center">Aucun prospect ne correspond. Modifiez la recherche ou ajoutez-en un.</td></tr>}</tbody>
      </table>
    </div>
    <nav className="mt-4 flex flex-wrap items-center gap-3 text-sm">
      {p > 1 && <Link href={lien(p - 1)} className="btn-ghost">Précédent</Link>}
      <span>Page {p} sur {pages} ({total.rows[0].n} prospects)</span>
      {p < pages && <Link href={lien(p + 1)} className="btn-ghost">Suivant</Link>}
    </nav>
  </main>;
}
