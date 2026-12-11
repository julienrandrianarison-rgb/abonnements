import { couleur, libelle } from "@/lib/ui";
export default function Badge({ s }: { s?: string | null }) {
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${couleur(s)}`}>{libelle(s)}</span>;
}
