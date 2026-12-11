import Link from "next/link";
import Logo from "@/components/Logo";
import NavDashboard from "@/components/NavDashboard";
import { deconnexion } from "./actions";
export default function DashLayout({ children }: { children: React.ReactNode }) {
  return <>
    <header className="sticky top-0 z-20 w-full border-b border-line bg-paper/85 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 md:flex-nowrap md:px-8">
        <Link href="/dashboard" className="order-1 flex min-w-0 items-center gap-3"><Logo /><span className="min-w-0 leading-tight"><b className="block truncate text-sm">Kynetic Solutions</b><span className="hidden text-xs text-muted sm:block">Abonnements & mailing</span></span></Link>
        {/* Mobile : navigation sur sa propre ligne, défilable horizontalement. Bureau : au centre-droite. */}
        <nav aria-label="Navigation principale" className="order-3 -mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 pb-1 text-sm md:order-2 md:mx-0 md:w-auto md:flex-1 md:justify-end md:overflow-visible md:p-0"><NavDashboard /></nav>
        <form action={deconnexion} className="order-2 md:order-3"><button className="btn-ghost px-3 py-1.5 text-sm">Se déconnecter</button></form>
      </div>
    </header>{children}</>;
}
