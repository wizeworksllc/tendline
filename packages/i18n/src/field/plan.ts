// The consultant app's full plan screen, English and Spanish (VISIT-15).
// Section titles are the agency's own words, with their Spanish from the template.

const en = {
  back: "Back",
  inThisPlan: "In this plan",
  finalSince: (day: string) => `Final since ${day}`,
  version: (n: number) => `Version ${n}`,
  stepDo: "Do",
  stepSay: "Say",
  steps: (n: number) => (n === 1 ? "1 step" : `${n} steps`),
  andMore: (first: string, more: number) => `${first} and ${more} more`,
  notFinal: "This plan is not final yet",
  notFinalText: "Follow the last final plan until the BCBA finishes this one.",
  openLatest: "Open the plan in use",
};

const es: typeof en = {
  back: "Volver",
  inThisPlan: "En este plan",
  finalSince: (day) => `Final desde ${day}`,
  version: (n) => `Versión ${n}`,
  stepDo: "Haga",
  stepSay: "Diga",
  steps: (n) => (n === 1 ? "1 paso" : `${n} pasos`),
  andMore: (first, more) => `${first} y ${more} más`,
  notFinal: "Este plan aún no es final",
  notFinalText: "Siga el último plan final hasta que el BCBA termine este.",
  openLatest: "Abrir el plan en uso",
};

export const plan = { en, es };
