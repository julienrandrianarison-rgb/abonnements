import { pool } from "@/lib/db";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";
export const dynamic = "force-dynamic";
async function abonner(f: FormData) {
  "use server";
  const v = (k: string) => String(f.get(k) ?? "").trim() || null;
  const email = v("email"); const nom = v("nom_entreprise");
  if (!email || !nom || f.get("consent") !== "on") redirect("/abonnement?e=1");
  const set = `statut_abonnement='abonne', est_abonne=true, date_abonnement=now(), date_desabonnement=NULL, motif_desabonnement=NULL, date_mise_a_jour=now(), source_inscription='formulaire_newsletter'`;
  const u = await pool.query(`UPDATE prospects_entreprises SET ${set}, token_desabonnement=COALESCE(token_desabonnement,$2) WHERE lower(email_principal)=lower($1)`, [email, randomBytes(32).toString("hex")]);
  if (!u.rowCount) await pool.query(
    `INSERT INTO prospects_entreprises (nom_entreprise, email_principal, emails, telephone_principal, localisation, segment_activite, token_desabonnement, statut_abonnement, est_abonne, date_abonnement, source_inscription)
     VALUES ($1,$2,$2,$3,$4,$5,$6,'abonne',true,now(),'formulaire_newsletter')
     ON CONFLICT (lower(nom_entreprise::text), lower(COALESCE(localisation, ''::text))) DO UPDATE SET email_principal=EXCLUDED.email_principal, ${set}`,
    [nom, email, v("telephone"), v("localisation"), v("segment"), randomBytes(32).toString("hex")]);
  redirect("/abonnement?ok=1");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { ok, e } = await searchParams;
  const box = "mx-4 mt-8 max-w-lg rounded-2xl border border-line bg-card p-5 sm:mx-auto sm:mt-16 sm:p-6";
  if (ok) return <main className={box}><h1 className="text-xl font-bold">Inscription enregistrée</h1><p className="mt-2">Merci, vous recevrez notre newsletter.</p></main>;
  return <main className={box}>
    <h1 className="text-xl font-bold">S’abonner à la newsletter</h1>
    {e && <p className="mt-2 text-sm text-danger">Renseignez le nom, l’email et cochez la case de consentement.</p>}
    <form action={abonner} className="mt-4 space-y-3">
      <div><label>Nom de l’entreprise</label><input name="nom_entreprise" required className="input" /></div>
      <div><label>Email</label><input name="email" type="email" required className="input" /></div>
      <div><label>Téléphone</label><input name="telephone" className="input" /></div>
      <div><label>Ville</label><input name="localisation" className="input" /></div>
      <div><label>Secteur d’activité</label><input name="segment" className="input" /></div>
      <p className="flex gap-2 text-sm"><input type="checkbox" name="consent" id="c" required /><label htmlFor="c" className="m-0 font-normal">J’accepte de recevoir la newsletter et je peux me désabonner à tout moment.</label></p>
      <button className="btn w-full">S’abonner</button>
    </form></main>;
}
