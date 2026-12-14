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
  // CRISIS-01: one tap to call during a crisis, above the plan.
  callForHelp: "Call for help",
  callCrisisLine: "Call the crisis line",
  call911: "Call 911",
  noCrisisLine: "The agency has not set a crisis line number yet. Call 911 if anyone is in danger.",
  whoToCall: "Who to call",
  call: (name: string) => `Call ${name}`,
  bcba: "BCBA",
  noPhone: "No phone on record",
  noBcba: "No BCBA on the team yet",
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
  callForHelp: "Pedir ayuda",
  callCrisisLine: "Llamar a la línea de crisis",
  call911: "Llamar al 911",
  noCrisisLine: "La agencia aún no tiene un número de línea de crisis. Llame al 911 si alguien está en peligro.",
  whoToCall: "A quién llamar",
  call: (name) => `Llamar a ${name}`,
  bcba: "BCBA",
  noPhone: "No hay teléfono registrado",
  noBcba: "Aún no hay un BCBA en el equipo",
};

export const plan = { en, es };
