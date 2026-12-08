import "./globals.css";
import { Inter, Instrument_Serif } from "next/font/google";
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-serif" });
export const metadata = { title: "Kynetic Solutions – Abonnements" };
export default function L({ children }: { children: React.ReactNode }) {
  return <html lang="fr" className={`${sans.variable} ${serif.variable}`}><body className="min-h-screen w-full">{children}</body></html>;
}
