// VISIT-09, D-128: what submitting a visit's service log will do, as the
// confirm dialog lists it (components.md, ConsequenceDialog). The API says it
// in the language the consultant reads the app in.
import type { Lang } from "./index.ts";

export interface SubmitImpactWords {
  locks: string;
  resubmits: string;
  cantChange: string;
  approved: string;
  passed: (units: string | null) => string;
  toReview: string;
  billedAfter: string;
  flagged: (n: number) => string;
  supervisorLooks: (flags: string, n: number) => string;
  milesForPay: (miles: string) => string;
  milesLocked: (money: string | null) => string;
  noteDraft: string;
  noteDraftText: string;
  nothingElse: string;
  timesStay: (units: string | null) => string;
  units: (n: number, unit: "hour" | "15min" | "day" | "visit") => string;
}

const en: SubmitImpactWords = {
  locks: "The service log locks",
  resubmits: "It goes back for review with your changes. The office's comment stays on file.",
  cantChange: "You can't change it after you submit. If the office sends it back, you can fix it and submit again.",
  approved: "The visit is approved",
  passed: (units) => `Every check passed, so it does not wait for review.${units ? ` ${units} come off the authorization.` : ""}`,
  toReview: "The visit goes to the office for review",
  billedAfter: "It is billed only after it is approved.",
  flagged: (n) => (n === 1 ? "1 check is flagged" : `${n} checks are flagged`),
  supervisorLooks: (flags, n) => `${flags}. Your supervisor looks at ${n === 1 ? "it" : "them"} before approving.`,
  milesForPay: (miles) => `${miles} mi go in for pay`,
  milesLocked: (money) => `${money ? `${money}. ` : ""}You can still change them until the visit is billed.`,
  noteDraft: "Your note stays a draft",
  noteDraftText: "Submit it on its own when it is done. Notes are not reviewed and are not on the bill.",
  nothingElse: "Nothing else changes",
  timesStay: (units) => `The check-in and check-out times${units ? ` and the ${units}` : ""} stay as recorded.`,
  units: (n, unit) => {
    const name = unit === "hour" ? "hour" : unit === "day" ? "day" : unit === "visit" ? "visit" : "unit";
    return `${n} ${n === 1 ? name : `${name}s`}`;
  },
};

const es: SubmitImpactWords = {
  locks: "El registro de servicio se bloquea",
  resubmits: "Vuelve a revisión con sus cambios. El comentario de la oficina queda archivado.",
  cantChange: "No puede cambiarlo después de enviarlo. Si la oficina lo devuelve, puede corregirlo y enviarlo otra vez.",
  approved: "La visita queda aprobada",
  passed: (units) => `Pasó todas las verificaciones, así que no espera revisión.${units ? ` Se descuentan ${units} de la autorización.` : ""}`,
  toReview: "La visita va a la oficina para revisión",
  billedAfter: "Se factura solo después de aprobarse.",
  flagged: (n) => (n === 1 ? "1 verificación está marcada" : `${n} verificaciones están marcadas`),
  supervisorLooks: (flags, n) => `${flags}. Su supervisor ${n === 1 ? "la revisa" : "las revisa"} antes de aprobar.`,
  milesForPay: (miles) => `${miles} mi se pagan`,
  milesLocked: (money) => `${money ? `${money}. ` : ""}Todavía puede cambiarlas hasta que la visita se facture.`,
  noteDraft: "Su nota sigue en borrador",
  noteDraftText: "Envíela aparte cuando esté lista. Las notas no se revisan y no van en la factura.",
  nothingElse: "Nada más cambia",
  timesStay: (units) => `Las horas de llegada y salida${units ? ` y las ${units}` : ""} quedan como se registraron.`,
  units: (n, unit) => {
    const one = n === 1;
    const name = unit === "hour" ? (one ? "hora" : "horas") : unit === "day" ? (one ? "día" : "días") : unit === "visit" ? (one ? "visita" : "visitas") : one ? "unidad" : "unidades";
    return `${n} ${name}`;
  },
};

/** D-170: the office submits a log whose times were typed, for the consultant. Only what differs. */
const office: Record<Lang, Partial<SubmitImpactWords>> = {
  en: {
    cantChange: "Its words can't change after this, unless it is sent back.",
    toReview: "The visit waits for review",
    supervisorLooks: (flags) => `${flags}. A person approves it.`,
    noteDraft: "The clinical note stays a draft",
    noteDraftText: "The consultant submits it on its own. Notes are not reviewed and are not on the bill.",
  },
  es: {
    cantChange: "Su texto no puede cambiar después de esto, a menos que se devuelva.",
    toReview: "La visita espera revisión",
    supervisorLooks: (flags) => `${flags}. Una persona la aprueba.`,
    noteDraft: "La nota clínica sigue en borrador",
    noteDraftText: "El consultor la envía aparte. Las notas no se revisan y no van en la factura.",
  },
};

/** `own`: the reader made the visit. */
export const submitImpactWords = (lang: Lang, own = true): SubmitImpactWords => ({ ...(lang === "es" ? es : en), ...(own ? {} : office[lang]) });
