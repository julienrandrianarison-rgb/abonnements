import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { creerSession } from "@/lib/auth";
async function connexion(f: FormData) {
  "use server";
  if (f.get("email") !== process.env.ADMIN_EMAIL || f.get("password") !== process.env.ADMIN_PASSWORD || !process.env.ADMIN_PASSWORD) redirect("/login?e=1");
  (await cookies()).set("session", await creerSession(String(f.get("email"))), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 28800 });
  redirect("/dashboard");
}
export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return <main className="grid min-h-screen place-items-center p-4">
    <form action={connexion} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-card p-6">
      <div className="flex items-center gap-3"><Logo /><b>Kynetic Solutions</b></div>
      <h1 className="text-3xl">Connexion</h1>
      {e && <p className="text-sm text-danger">Email ou mot de passe incorrect.</p>}
      <div><label>Email</label><input name="email" type="email" required className="input" /></div>
      <div><label>Mot de passe</label><input name="password" type="password" required className="input" /></div>
      <button className="btn w-full">Se connecter</button>
    </form></main>;
}
