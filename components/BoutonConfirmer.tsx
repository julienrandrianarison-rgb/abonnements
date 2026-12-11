"use client";
// Bouton de formulaire qui demande une confirmation avant d'envoyer (suppressions, vidages).
export default function BoutonConfirmer({ message, className, children }: { message: string; className?: string; children: React.ReactNode }) {
  return <button className={className} onClick={e => { if (!confirm(message)) e.preventDefault(); }}>{children}</button>;
}
