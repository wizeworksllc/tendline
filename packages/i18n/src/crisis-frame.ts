// Crisis mode (components.md, CrisisFrame): the words of the dark band, the
// pinned plan steps and the leave question, for the staff and consultant apps.
import type { Lang } from "./index.ts";

/** Where what is typed during the call is kept until it is saved. */
export type CrisisKeep = "screen" | "device";

export interface CrisisFrameWords {
  /** The band's name for assistive technology. */
  band: string;
  /** First in the band, after the live dot. */
  live: string;
  /** Before the running clock. */
  callTime: string;
  /** First in the band when the phone line says the call is already over: logging it after. */
  ended: string;
  /** Read out for a call that is already over. */
  lasted: (minutes: number) => string;
  /** Read out at most once a minute, never every second. */
  running: (minutes: number) => string;
  /** Before the client's initials. The band shows initials only: it can be seen across a room. */
  client: string;
  /** After the initials: "HM · Caller: Mother". */
  callerIs: (caller: string) => string;
  /** Until "Who called" is filled. */
  noCaller: string;
  sendConsultant: string;
  endCall: string;
  ending: string;
  /** Where the typing is kept, as the band says it. */
  kept: (keep: CrisisKeep, savedAt: string | null) => string;
  /** The connection dropped: typing goes on, and the band says so. */
  offline: (keep: CrisisKeep) => string;
  /** End call pressed with no connection. */
  endOffline: (keep: CrisisKeep) => string;
  /** The field app found what was typed on this device and put it back. */
  restored: (at: string) => string;
  /** The pinned steps. */
  steps: string;
  current: string;
  triedAt: (time: string) => string;
  tried: string;
  markTried: (step: string) => string;
  /** What the step says to tell the caller. */
  say: (words: string) => string;
  /** Leaving while the call runs. */
  leaveTitle: string;
  leaveBody: (keep: CrisisKeep) => string;
  stay: string;
  leave: string;
}

const minutes = { en: (n: number) => (n === 1 ? "1 minute" : `${n} minutes`), es: (n: number) => (n === 1 ? "1 minuto" : `${n} minutos`) };

const words: Record<Lang, CrisisFrameWords> = {
  en: {
    band: "Crisis call in progress",
    live: "Live crisis call",
    callTime: "Call time",
    ended: "Call ended",
    lasted: (n) => `The call lasted ${minutes.en(Math.max(1, n))}`,
    running: (n) => (n === 0 ? "Call started" : `Call running for ${minutes.en(n)}`),
    client: "Individual",
    callerIs: (c) => `Caller: ${c}`,
    noCaller: "Caller not entered",
    sendConsultant: "Send a consultant",
    endCall: "End and save",
    ending: "Saving…",
    kept: (keep, at) =>
      keep === "screen" ? "Kept on this screen until you end the call" : at ? `Saved on this device at ${at}` : "Saves on this device every 2 seconds",
    offline: (keep) => (keep === "screen" ? "No connection. Keep typing: it stays on this screen" : "No connection. Keep typing: it saves on this device"),
    endOffline: (keep) =>
      keep === "screen"
        ? "No connection, so the call is not saved yet. Keep this screen open and end the call again when the connection is back."
        : "No connection, so the call is not sent yet. It is saved on this device. End the call again when you have signal.",
    restored: (at) => `Put back what you typed on this device at ${at}.`,
    steps: "Plan steps",
    current: "Current step",
    triedAt: (time) => `Tried at ${time}`,
    tried: "Tried",
    markTried: (step) => `Tried: ${step}`,
    say: (words) => `Say: “${words}”`,
    leaveTitle: "Call still running. Leave anyway?",
    leaveBody: (keep) =>
      keep === "screen"
        ? "Nothing you typed is saved until you end the call. Leaving loses it."
        : "What you typed stays on this device for 12 hours. Open this individual's call again to end it.",
    stay: "Stay on the call",
    leave: "Leave anyway",
  },
  es: {
    band: "Llamada de crisis activa",
    live: "Llamada de crisis en curso",
    callTime: "Tiempo de llamada",
    ended: "Llamada terminada",
    lasted: (n) => `La llamada duró ${minutes.es(Math.max(1, n))}`,
    running: (n) => (n === 0 ? "Llamada iniciada" : `Llamada en curso desde hace ${minutes.es(n)}`),
    client: "Persona",
    callerIs: (c) => `Llama: ${c}`,
    noCaller: "Falta quién llama",
    sendConsultant: "Enviar a un consultor",
    endCall: "Terminar y guardar",
    ending: "Guardando…",
    kept: (keep, at) =>
      keep === "screen"
        ? "Se conserva en esta pantalla hasta que termine la llamada"
        : at
          ? `Guardado en este dispositivo a las ${at}`
          : "Se guarda en este dispositivo cada 2 segundos",
    offline: (keep) => (keep === "screen" ? "Sin conexión. Siga escribiendo: se conserva en esta pantalla" : "Sin conexión. Siga escribiendo: se guarda en este dispositivo"),
    endOffline: (keep) =>
      keep === "screen"
        ? "Sin conexión, así que la llamada aún no está guardada. Deje esta pantalla abierta y termine la llamada otra vez cuando vuelva la conexión."
        : "Sin conexión, así que la llamada aún no se envió. Está guardada en este dispositivo. Termine la llamada otra vez cuando tenga señal.",
    restored: (at) => `Se recuperó lo que escribió en este dispositivo a las ${at}${at.endsWith(".") ? "" : "."}`,
    steps: "Pasos del plan",
    current: "Paso actual",
    triedAt: (time) => `Intentado a las ${time}`,
    tried: "Intentado",
    markTried: (step) => `Intentado: ${step}`,
    say: (words) => `Diga: “${words}”`,
    leaveTitle: "La llamada sigue en curso. ¿Salir de todos modos?",
    leaveBody: (keep) =>
      keep === "screen"
        ? "Nada de lo que escribió se guarda hasta que termine la llamada. Si sale, se pierde."
        : "Lo que escribió se queda en este dispositivo durante 12 horas. Abra otra vez la llamada de esta persona para terminarla.",
    stay: "Seguir en la llamada",
    leave: "Salir de todos modos",
  },
};

/** The crisis frame's words in `lang`. */
export const crisisFrameWords = (lang: Lang): CrisisFrameWords => words[lang];
