"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const LIENS = [["/dashboard", "Prospects"], ["/dashboard/campagnes", "Campagnes"], ["/dashboard/emails", "Templates email"]] as const;
export default function NavDashboard() {
  const p = usePathname();
  const actif = (h: string) => h === "/dashboard" ? p === h || /^\/dashboard\/(\d+|nouveau)$/.test(p) : p.startsWith(h);
  return <>{LIENS.map(([h, l]) => <Link key={h} href={h} aria-current={actif(h) ? "page" : undefined}
    className="shrink-0 rounded-full px-3 py-1.5 text-muted hover:text-ink aria-[current=page]:bg-white/10 aria-[current=page]:text-ink">{l}</Link>)}</>;
}
