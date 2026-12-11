import { pool, STATUT_DESABONNEMENT } from "@/lib/db";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
const MOTIFS = ["Je reçois trop d’emails", "Le contenu ne me concerne pas", "Je ne me suis jamais inscrit", "Je n’ai plus besoin de ce service"];
async function desabonner(f: FormData) {
  "use server";
  const motif = f.get("motif") === "autre" ? String(f.get("autre") || "Autre").slice(0, 1000) : String(f.get("motif") || "Non précisé");
  await pool.query(`UPDATE prospects_entreprises SET statut_abonnement=$1, est_abonne=false, date_desabonnement=now(), motif_desabonnement=$2, date_mise_a_jour=now() WHERE token_desabonnement=$3`, [STATUT_DESABONNEMENT, motif, f.get("token")]);
  redirect("/desabonnement?ok=1");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string; ok?: string }> }) {
  const { token, ok } = await searchParams;
  const box = "mx-4 mt-8 max-w-lg rounded-2xl border border-line bg-card p-5 sm:mx-auto sm:mt-16 sm:p-6";
  if (ok) return <main className={box}><h1 className="text-xl font-bold">Vous êtes désabonné</h1><p className="mt-2">Vous ne recevrez plus nos emails.</p></main>;
  const r = token ? (await pool.query("SELECT email_principal FROM prospects_entreprises WHERE token_desabonnement=$1", [token])).rows[0] : null;
  if (!r) return <main className={box}><h1 className="text-xl font-bold">Lien invalide</h1><p className="mt-2">Ce lien de désabonnement est incorrect ou expiré. Utilisez le lien présent dans votre dernier email.</p></main>;
  return <main className={box}>
    <h1 className="text-xl font-bold">Se désabonner</h1>
    <p className="mb-4 mt-1 text-sm">Adresse concernée : {r.email_principal ?? "votre adresse"}</p>
    <form action={desabonner} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <p className="text-sm font-semibold">Pourquoi partez-vous ? (facultatif)</p>
      {MOTIFS.map(m => <p key={m} className="flex gap-2"><input type="radio" name="motif" value={m} id={m} /><label htmlFor={m} className="m-0 font-normal">{m}</label></p>)}
      <p className="flex gap-2"><input type="radio" name="motif" value="autre" id="autre" /><label htmlFor="autre" className="m-0 font-normal">Autre raison</label></p>
      <textarea name="autre" rows={3} placeholder="Précisez votre raison" className="input" />
      <button className="btn w-full bg-danger">Confirmer le désabonnement</button>
    </form></main>;
}
