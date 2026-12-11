import Link from "next/link";
import { pool, JOIN_TOKEN } from "@/lib/db";
import { lierTemplate } from "../campagnes/actions";
export const dynamic = "force-dynamic";
const VUES = [["apercu", "Aperçu"], ["texte", "Texte brut"], ["html", "Code HTML"]] as const;
// La société est retrouvée grâce au token de désabonnement présent dans le HTML ; la campagne via email_contenus.id_campagne.
const JOIN = `${JOIN_TOKEN} LEFT JOIN campagne_mailing m ON m.id = c.id_campagne`;
export default async function Emails({ searchParams }: { searchParams: Promise<{ id?: string; q?: string; vue?: string; mobile?: string; campagne?: string; msg?: string }> }) {
  const { id, q = "", vue = "apercu", mobile, campagne = "", msg } = await searchParams;
  const [res, campagnes] = await Promise.all([
    pool.query(`SELECT c.id, c.email_id, c.titre_brut, c.created_at, p.nom_entreprise, m.nom campagne FROM email_contenus c ${JOIN}
      WHERE ($1 = '' OR c.titre_brut ILIKE '%'||$1||'%' OR p.nom_entreprise ILIKE '%'||$1||'%')
        AND ($2 = '' OR ($2 = 'aucune' AND c.id_campagne IS NULL) OR c.id_campagne::text = $2)
      ORDER BY c.created_at DESC NULLS LAST LIMIT 300`, [q, campagne]),
    pool.query(`SELECT id, nom FROM campagne_mailing ORDER BY updated_at DESC`),
  ]);
  const liste = res.rows;
  const selId = id ?? liste[0]?.id;
  const sel = selId && /^\d+$/.test(String(selId)) ? (await pool.query(`SELECT c.*, p.nom_entreprise, p.email_principal, p.id AS prospect_id, m.nom AS campagne FROM email_contenus c ${JOIN} WHERE c.id=$1`, [selId])).rows[0] : null;
  const url = (o: Record<string, string | undefined>) => `/dashboard/emails?${new URLSearchParams(Object.entries({ q, vue, mobile, campagne, id: String(selId ?? ""), ...o }).filter(([, v]) => v) as [string, string][])}`;
  return <main className="grid w-full gap-4 px-4 py-6 md:px-8 lg:grid-cols-[minmax(280px,1fr)_3fr]">
    <aside className="carte min-w-0">
      <form className="flex flex-wrap gap-2 border-b border-line p-3">
        <input name="q" defaultValue={q} placeholder="Rechercher un titre ou une société" className="input min-w-0 flex-1 basis-48" />
        <select name="campagne" defaultValue={campagne} aria-label="Filtrer par campagne" className="input min-w-0 flex-1 basis-40">
          <option value="">Toutes les campagnes</option><option value="aucune">Sans campagne</option>{campagnes.rows.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <button className="btn-ghost px-4 text-sm">Filtrer</button>
      </form>
      <ul className="max-h-72 overflow-y-auto lg:max-h-[75vh]">{liste.map(e => <li key={e.id}>
        <Link href={url({ id: String(e.id) })} className={`block border-b border-line px-4 py-3 hover:bg-white/5 ${String(e.id) === String(selId) ? "border-l-2 border-l-brand bg-white/5" : ""}`}>
          <b className="block truncate text-sm">{e.nom_entreprise ?? `Email n° ${e.email_id}`}</b>
          <span className="block truncate text-xs text-muted">{e.titre_brut || "(sans titre)"} · {e.created_at?.toLocaleDateString("fr-FR")}</span>
          {e.campagne && <span className="mt-1 block truncate text-xs text-brand">{e.campagne}</span>}</Link></li>)}
        {!liste.length && <li className="p-4 text-sm text-muted">Aucun template trouvé.</li>}</ul>
    </aside>
    {sel ? <section className="carte min-w-0 p-4 md:p-6">
      {msg && <p role="status" className="mb-4 rounded-xl border border-brand/40 bg-brand/10 px-4 py-2 text-sm">{msg}</p>}
      <p className="text-xs text-muted">Template n° {sel.id} · email_id {sel.email_id}{sel.sent_email ? ` · envoyé le ${sel.date_sent_email?.toLocaleString("fr-FR") ?? "?"}` : " · non envoyé"}</p>
      <h1 className="mt-1 text-2xl md:text-3xl">{sel.titre_brut || "(sans titre)"}</h1>
      <p className="mt-1 break-words text-sm text-muted">{sel.nom_entreprise ? <>Pour <Link href={`/dashboard/${sel.prospect_id}`} className="text-brand underline">{sel.nom_entreprise}</Link> · {sel.email_principal ?? "sans email"}</> : "Société non retrouvée (aucun token de désabonnement reconnu dans le HTML)."}</p>
      <form action={lierTemplate} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input type="hidden" name="id_template" value={sel.id} /><input type="hidden" name="retour" value={url({ msg: undefined })} />
        <label htmlFor="camp" className="m-0 shrink-0">Campagne</label>
        <select id="camp" name="id_campagne" defaultValue={sel.id_campagne ?? ""} className="input sm:max-w-xs"><option value="">Aucune campagne</option>{campagnes.rows.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <button className="btn-ghost text-sm">Enregistrer</button>
        {sel.id_campagne && <Link href={`/dashboard/campagnes/${sel.id_campagne}`} className="text-sm text-brand underline">Ouvrir la campagne</Link>}
      </form>
      <div className="my-4 flex flex-wrap gap-2">{VUES.map(([v, l]) => <Link key={v} href={url({ vue: v })} aria-current={vue === v} className="btn-ghost text-sm">{l}</Link>)}
        {vue === "apercu" && <Link href={url({ mobile: mobile ? undefined : "1" })} className="btn-ghost text-sm">{mobile ? "Vue bureau" : "Vue mobile"}</Link>}</div>
      {vue === "apercu" && <div className="overflow-x-auto rounded-xl bg-[#e9e9ef] p-2 sm:p-3"><iframe title="Aperçu de l’email" sandbox="" srcDoc={sel.html_brut} className={`mx-auto block h-[60vh] rounded-lg bg-white sm:h-[70vh] ${mobile ? "w-[390px] max-w-none" : "w-full"}`} /></div>}
      {vue === "texte" && <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-paper p-4 text-sm">{sel.texte_brut || "Aucune version texte brut enregistrée."}</pre>}
      {vue === "html" && <pre className="max-h-[70vh] overflow-auto rounded-xl border border-line bg-paper p-4 text-xs"><code>{sel.html_brut}</code></pre>}
    </section> : <section className="carte p-6 text-muted">Sélectionnez un template dans la liste.</section>}
  </main>;
}
