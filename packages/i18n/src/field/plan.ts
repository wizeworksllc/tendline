// The consultant app's full plan screen, English and Spanish (VISIT-15).
// Section titles are the agency's own words, with their Spanish from the template.
import { callForHelpWords, planVersion } from "../call-for-help.ts";

const en = {
  back: "Back",
  inThisPlan: "In this plan",
  finalSince: (day: string) => `Final since ${day}`,
  version: planVersion.en,
  stepDo: "Do",
  stepSay: "Say",
  steps: (n: number) => (n === 1 ? "1 step" : `${n} steps`),
  andMore: (first: string, more: number) => `${first} and ${more} more`,
  notFinal: "This plan is not final yet",
  notFinalText: "Follow the last final plan until the BCBA finishes this one.",
  openLatest: "Open current plan",
  // CRISIS-01: one tap to call during a crisis, above the plan. The same words as the portal.
  ...callForHelpWords.en,
  bcba: "BCBA",
  noBcba: "No BCBA on the team yet",
};

const es: typeof en = {
  back: "Volver",
  inThisPlan: "En este plan",
  finalSince: (day) => `Final desde el ${day}`,
  version: planVersion.es,
  stepDo: "Haga",
  stepSay: "Diga",
  steps: (n) => (n === 1 ? "1 paso" : `${n} pasos`),
  andMore: (first, more) => `${first} y ${more} más`,
  notFinal: "Este plan aún no es final",
  notFinalText: "Siga el último plan final hasta que el BCBA termine este.",
  openLatest: "Abrir plan vigente",
  ...callForHelpWords.es,
  bcba: "BCBA",
  noBcba: "Aún no hay un BCBA en el equipo",
};

export const plan = { en, es };
