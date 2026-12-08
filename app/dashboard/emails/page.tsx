import Link from "next/link";
import { pool } from "@/lib/db";
export const dynamic = "force-dynamic";
const VUES = [["apercu", "Aperçu"], ["texte", "Texte brut"], ["html", "Code HTML"]] as const;
// La société est retrouvée grâce au token de désabonnement présent dans le HTML.
const JOIN = `LEFT JOIN prospects_entreprises p ON p.token_desabonnement = substring(c.html_brut from 'token=([a-f0-9]+)')`;
export default async function Emails({ searchParams }: { searchParams: Promise<{ id?: string; q?: string; vue?: string; mobile?: string }> }) {
  const { id, q = "", vue = "apercu", mobile } = await searchParams;
  const liste = (await pool.query(`SELECT c.id, c.email_id, c.titre_brut, c.created_at, p.nom_entreprise, p.email_principal FROM email_contenus c ${JOIN}
    WHERE $1 = '' OR c.titre_brut ILIKE '%'||$1||'%' OR p.nom_entreprise ILIKE '%'||$1||'%' ORDER BY c.created_at DESC NULLS LAST LIMIT 300`, [q])).rows;
  const selId = id ?? liste[0]?.id;
  const sel = selId ? (await pool.query(`SELECT c.*, p.nom_entreprise, p.email_principal, p.id AS prospect_id FROM email_contenus c ${JOIN} WHERE c.id=$1`, [selId])).rows[0] : null;
  const url = (o: Record<string, string | undefined>) => `/dashboard/emails?${new URLSearchParams(Object.entries({ q, vue, mobile, id: String(selId ?? ""), ...o }).filter(([, v]) => v) as [string, string][])}`;
  return <main className="grid w-full gap-4 px-4 py-6 md:px-8 lg:grid-cols-[minmax(280px,1fr)_3fr]">
    <aside className="rounded-2xl border border-line bg-card">
      <form className="border-b border-line p-3"><input name="q" defaultValue={q} placeholder="Rechercher un titre ou une société" className="input" /></form>
      <ul className="max-h-[75vh] overflow-y-auto">{liste.map(e => <li key={e.id}>
        <Link href={url({ id: String(e.id) })} className={`block border-b border-line px-4 py-3 hover:bg-white/5 ${String(e.id) === String(selId) ? "border-l-2 border-l-brand bg-white/5" : ""}`}>
          <b className="block truncate text-sm">{e.nom_entreprise ?? `Email n° ${e.email_id}`}</b>
          <span className="block truncate text-xs text-muted">{e.titre_brut || "(sans titre)"} · {e.created_at?.toLocaleDateString("fr-FR")}</span></Link></li>)}
        {!liste.length && <li className="p-4 text-sm text-muted">Aucun template trouvé.</li>}</ul>
    </aside>
    {sel ? <section className="min-w-0 rounded-2xl border border-line bg-card p-4 md:p-6">
      <p className="text-xs uppercase tracking-widest text-muted">Template n° {sel.id} · email_id {sel.email_id}</p>
      <h1 className="mt-1 text-3xl">{sel.titre_brut || "(sans titre)"}</h1>
      <p className="mt-1 text-sm text-muted">{sel.nom_entreprise ? <>Pour <Link href={`/dashboard/${sel.prospect_id}`} className="text-brand underline">{sel.nom_entreprise}</Link> · {sel.email_principal ?? "sans email"}</> : "Société non retrouvée (aucun token de désabonnement reconnu dans le HTML)."}</p>
      <div className="my-4 flex flex-wrap gap-2">{VUES.map(([v, l]) => <Link key={v} href={url({ vue: v })} aria-current={vue === v} className="btn-ghost text-sm">{l}</Link>)}
        {vue === "apercu" && <Link href={url({ mobile: mobile ? undefined : "1" })} className="btn-ghost text-sm">{mobile ? "Vue bureau" : "Vue mobile"}</Link>}</div>
      {vue === "apercu" && <div className="overflow-x-auto rounded-xl bg-[#e9e9ef] p-3"><iframe title="Aperçu de l’email" sandbox="" srcDoc={sel.html_brut} className={`mx-auto block h-[70vh] rounded-lg bg-white ${mobile ? "w-[390px]" : "w-full"}`} /></div>}
      {vue === "texte" && <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-paper p-4 text-sm">{sel.texte_brut || "Aucune version texte brut enregistrée."}</pre>}
      {vue === "html" && <pre className="max-h-[70vh] overflow-auto rounded-xl border border-line bg-paper p-4 text-xs"><code>{sel.html_brut}</code></pre>}
    </section> : <section className="rounded-2xl border border-line bg-card p-6 text-muted">Sélectionnez un template dans la liste.</section>}
  </main>;
}
