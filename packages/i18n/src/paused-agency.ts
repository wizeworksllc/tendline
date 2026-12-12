// TEN-06: what every app at a suspended agency's address says. True and plain:
// the agency is paused, nothing is lost, and who can sort it out.
import type { Lang } from "./index.ts";

export interface PausedAgencyWords {
  pageTitle: string;
  title: (agency: string) => string;
  text: (agency: string) => string;
  crisis: string;
}

const en: PausedAgencyWords = {
  pageTitle: "Agency paused",
  title: (agency) => `${agency} is paused`,
  text: (agency) =>
    `Nobody at ${agency} can sign in right now. Nothing has been deleted. An Owner of ${agency} can contact Tendline to resume it.`,
  crisis: "In a crisis, call 911.",
};

const es: PausedAgencyWords = {
  pageTitle: "Agencia en pausa",
  title: (agency) => `${agency} está en pausa`,
  text: (agency) =>
    `Nadie de ${agency} puede entrar por ahora. No se ha borrado nada. Un Dueño de ${agency} puede comunicarse con Tendline para reanudarla.`,
  crisis: "En una crisis, llame al 911.",
};

export function pausedAgencyWords(lang: Lang): PausedAgencyWords {
  return lang === "es" ? es : en;
}
