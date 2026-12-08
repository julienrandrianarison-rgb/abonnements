import Link from "next/link";
import Logo from "@/components/Logo";
import { deconnexion } from "./actions";
export default function DashLayout({ children }: { children: React.ReactNode }) {
  return <>
    <header className="sticky top-0 z-10 flex w-full flex-wrap items-center justify-between gap-3 border-b border-line bg-paper/80 px-4 py-3 backdrop-blur md:px-8">
      <Link href="/dashboard" className="flex items-center gap-3"><Logo /><span className="leading-tight"><b className="block text-sm">Kynetic Solutions</b><span className="text-xs text-muted">Abonnements & mailing</span></span></Link>
      <nav className="flex items-center gap-5 text-sm"><Link href="/dashboard" className="hover:text-brand">Prospects</Link><Link href="/dashboard/emails" className="hover:text-brand">Templates email</Link>
        <form action={deconnexion}><button className="btn-ghost text-sm">Se déconnecter</button></form></nav>
    </header>{children}</>;
}
