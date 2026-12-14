// The "Call for help" card on a crisis plan, English and Spanish (CRISIS-01). The
// consultant app's full plan and the family portal's plan say it in the same words.
// The crisis line's number is the agency's own setting, never a word here.
import type { Lang } from "./index.ts";

const en = {
  callForHelp: "Call for help",
  callCrisisLine: "Call crisis line",
  call911: "Call 911",
  noCrisisLine: "The agency has not set a crisis line number yet. Call 911 if anyone is in danger.",
  whoToCall: "Who to call",
  call: (name: string) => `Call ${name}`,
  noPhone: "No phone on record",
};

export type CallForHelpWords = typeof en;

const es: CallForHelpWords = {
  callForHelp: "Pedir ayuda",
  callCrisisLine: "Llamar línea de crisis",
  call911: "Llamar al 911",
  noCrisisLine: "La agencia aún no tiene un número de línea de crisis. Llame al 911 si alguien está en peligro.",
  whoToCall: "A quién llamar",
  call: (name) => `Llamar a ${name}`,
  noPhone: "No hay teléfono registrado",
};

export const callForHelpWords: Record<Lang, CallForHelpWords> = { en, es };

/** "Version 3": a plan's version, said the same way in every app (page review P05). */
export const planVersion: Record<Lang, (n: number) => string> = {
  en: (n) => `Version ${n}`,
  es: (n) => `Versión ${n}`,
};
