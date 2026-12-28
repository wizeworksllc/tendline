// CRISIS-07: the red "Crisis call" button on every page of the office and
// consultant apps, and the box it opens. English and Spanish.
import type { Lang } from "./index.ts";

const en = {
  title: "Crisis call",
  danger: "Danger to life? Call 911 first.",
  needHelp: "I need help now",
  onCall: (name: string, until: string) => `${name} is on call until ${until}.`,
  youOnCall: (until: string) => `You are on call until ${until}.`,
  nobody: "Nobody is on call now. Call the number anyway, or call the office.",
  copy: "Copy",
  copied: "Copied",
  copyFailed: "The number was not copied. Select it and copy it yourself.",
  call: "Call",
  callLine: "Call the crisis line",
  noNumber: "The agency has no crisis line number yet. The office adds it in Settings, General.",
  answered: "I answered a call",
  answeredText: "Choose who it is about. The plan opens, and the clock starts.",
  search: "Find by name or UCI",
  here: "The page you are on",
  atHome: (city: string | null) => (city ? `Home, ${city}` : "Home"),
  noPlan: "No plan",
  loading: "Getting the list",
  failed: "The list did not load. You can still call the number.",
  again: "Try again",
  noPeople: "No individuals on the crisis line yet.",
  noMatch: "No individual matches. Check the spelling, or ask for the UCI.",
  moreToFind: (n: number) => `Type a name to find ${n} more.`,
  calls: "Crisis calls",
  callsText: "The person on call writes the log.",
  seeCalls: "See calls",
  back: "Back to call",
  /** Beside the time in a phone's top bar, where the full words do not fit. */
  backShort: "Call",
};
export type CrisisCallWords = typeof en;

/** Ends in one full stop: a Spanish time already ends in one ("8 a. m."). */
const sentence = (text: string) => (text.endsWith(".") ? text : `${text}.`);

const es: CrisisCallWords = {
  title: "Llamada de crisis",
  danger: "¿Peligro de vida? Llame primero al 911.",
  needHelp: "Necesito ayuda ahora",
  onCall: (name, until) => sentence(`${name} está de guardia hasta ${until}`),
  youOnCall: (until) => sentence(`Usted está de guardia hasta ${until}`),
  nobody: "Nadie está de guardia ahora. Llame al número de todos modos, o llame a la oficina.",
  copy: "Copiar",
  copied: "Copiado",
  copyFailed: "El número no se copió. Selecciónelo y cópielo usted.",
  call: "Llamar",
  callLine: "Llamar a la línea de crisis",
  noNumber: "La agencia aún no tiene número de línea de crisis. La oficina lo agrega en Configuración, General.",
  answered: "Contesté una llamada",
  answeredText: "Elija de quién se trata. Se abre el plan y empieza el reloj.",
  search: "Buscar por nombre o UCI",
  here: "La página en la que está",
  atHome: (city) => (city ? `En casa, ${city}` : "En casa"),
  noPlan: "Sin plan",
  loading: "Buscando la lista",
  failed: "La lista no se cargó. Aún puede llamar al número.",
  again: "Intentar de nuevo",
  noPeople: "Aún no hay individuos en la línea de crisis.",
  noMatch: "Ningún individuo coincide. Revise la ortografía o pida el UCI.",
  moreToFind: (n) => `Escriba un nombre para buscar entre ${n} más.`,
  calls: "Llamadas de crisis",
  callsText: "La persona de guardia escribe el registro.",
  seeCalls: "Ver llamadas",
  back: "Volver a la llamada",
  backShort: "Llamada",
};

export const crisisCallWords = (lang: Lang): CrisisCallWords => (lang === "es" ? es : en);
