// VISIT-09: what signing a session note will do, as the confirm dialog lists
// it (components.md, ConsequenceDialog). The API says it in the language the
// consultant reads the app in.
import type { Lang } from "./index.ts";

export interface SignImpactWords {
  locks: string;
  replacesSentBack: string;
  cantChange: string;
  approved: string;
  passed: (units: string | null) => string;
  toReview: string;
  billedAfter: string;
  flagged: (n: number) => string;
  supervisorLooks: (flags: string, n: number) => string;
  milesForPay: (miles: string) => string;
  milesLocked: (money: string | null) => string;
  nothingElse: string;
  timesStay: (units: string | null) => string;
  units: (n: number, unit: "hour" | "15min" | "day" | "visit") => string;
}

const en: SignImpactWords = {
  locks: "The note locks",
  replacesSentBack: "It replaces the note the office sent back, which stays on file. You can't change it after you sign.",
  cantChange: "You can't change it after you sign. If the office sends the visit back, you can fix it and sign again.",
  approved: "The visit is approved",
  passed: (units) => `Every check passed, so it does not wait for review.${units ? ` ${units} come off the authorization.` : ""}`,
  toReview: "The visit goes to the office for review",
  billedAfter: "It is billed only after it is approved.",
  flagged: (n) => (n === 1 ? "1 check is flagged" : `${n} checks are flagged`),
  supervisorLooks: (flags, n) => `${flags}. Your supervisor looks at ${n === 1 ? "it" : "them"} before approving.`,
  milesForPay: (miles) => `${miles} mi go in for pay`,
  milesLocked: (money) => `${money ? `${money}. ` : ""}The miles can't change after you sign.`,
  nothingElse: "Nothing else changes",
  timesStay: (units) => `The check-in and check-out times${units ? ` and the ${units}` : ""} stay as recorded.`,
  units: (n, unit) => {
    const name = unit === "hour" ? "hour" : unit === "day" ? "day" : unit === "visit" ? "visit" : "unit";
    return `${n} ${n === 1 ? name : `${name}s`}`;
  },
};

const es: SignImpactWords = {
  locks: "La nota se bloquea",
  replacesSentBack: "Reemplaza la nota que la oficina devolvió, que queda archivada. No puede cambiarla después de firmar.",
  cantChange: "No puede cambiarla después de firmar. Si la oficina devuelve la visita, puede corregirla y firmar otra vez.",
  approved: "La visita queda aprobada",
  passed: (units) => `Pasó todas las verificaciones, así que no espera revisión.${units ? ` Se descuentan ${units} de la autorización.` : ""}`,
  toReview: "La visita va a la oficina para revisión",
  billedAfter: "Se factura solo después de aprobarse.",
  flagged: (n) => (n === 1 ? "1 verificación está marcada" : `${n} verificaciones están marcadas`),
  supervisorLooks: (flags, n) => `${flags}. Su supervisor ${n === 1 ? "la revisa" : "las revisa"} antes de aprobar.`,
  milesForPay: (miles) => `${miles} mi se pagan`,
  milesLocked: (money) => `${money ? `${money}. ` : ""}Las millas no pueden cambiar después de firmar.`,
  nothingElse: "Nada más cambia",
  timesStay: (units) => `Las horas de llegada y salida${units ? ` y las ${units}` : ""} quedan como se registraron.`,
  units: (n, unit) => {
    const one = n === 1;
    const name = unit === "hour" ? (one ? "hora" : "horas") : unit === "day" ? (one ? "día" : "días") : unit === "visit" ? (one ? "visita" : "visitas") : one ? "unidad" : "unidades";
    return `${n} ${name}`;
  },
};

export const signImpactWords = (lang: Lang): SignImpactWords => (lang === "es" ? es : en);
