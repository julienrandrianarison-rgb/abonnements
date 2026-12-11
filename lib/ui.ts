const LIBELLES: Record<string, string> = {
  non_abonne: "non abonné", abonne: "abonné", desabonne: "désabonné", rebond: "rebond", plaint: "plainte",
  brouillon: "brouillon", planifiee: "planifiée", en_cours: "en cours", en_pause: "en pause", terminee: "terminée", archivee: "archivée",
  en_attente: "en attente", envoye: "envoyé", ouvert: "ouvert", clique: "cliqué", erreur: "erreur", exclu: "exclu",
};
export const libelle = (s?: string | null) => (s ? LIBELLES[s] ?? s.replaceAll("_", " ") : "—");
const COULEURS: Record<string, string> = {
  abonne: "bg-brand/10 text-brand", non_abonne: "bg-paper text-muted",
  brouillon: "bg-paper text-muted", planifiee: "bg-highlight/10 text-highlight", en_cours: "bg-brand/15 text-brand",
  en_pause: "bg-white/10 text-ink", terminee: "bg-ok/10 text-ok", archivee: "bg-paper text-muted",
  en_attente: "bg-paper text-muted", envoye: "bg-brand/10 text-brand", ouvert: "bg-highlight/10 text-highlight", clique: "bg-ok/10 text-ok", exclu: "bg-white/10 text-muted",
};
export const couleur = (s?: string | null) => COULEURS[s ?? ""] ?? "bg-danger/10 text-danger";
