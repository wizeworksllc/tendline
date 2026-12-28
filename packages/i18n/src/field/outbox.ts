// The consultant app's outbox words, English and Spanish (VISIT-11). The
// outbox is "Por enviar"; no signal is "sin señal".
import type { SyncKind } from "@tendline/contracts";

const kind: Record<SyncKind, string> = {
  check_in: "Check-in",
  check_out: "Check-out",
  note: "Note",
  behavior: "Behavior data",
  goals: "Goal data",
  log: "Service log",
  session_check_in: "Session check-in",
  session_check_out: "Session check-out",
};

const en = {
  title: "Waiting to send",
  backToToday: "Back to Today",
  /** What a waiting item is, named from its kind when it is shown. */
  kind,
  manualCheckIn: "Check-in by hand",
  stillOffline: "Still no connection. It sends by itself when you have signal.",
  noSignal: "No signal",
  noSignalText:
    "Check-ins, check-outs and note answers are saved on this device, locked so only this app can read them. They send by themselves when you have signal.",
  checkedInHere: (time: string) => `Checked in on this device at ${time}`,
  locating: "Finding your location…",
  endVisit: "End visit",
  notAccepted: "Not accepted",
  notAcceptedText: "The office did not take these. Tell them what happened, then remove them.",
  noReason: "The server refused it",
  /** VISIT-11: why the office refused an item, by the code the sync gives. */
  refusedFor: {
    FUTURE_TIME: "Its time is later than this phone's time now. Check the phone's clock.",
    TOO_OLD: "It is more than 7 days old.",
    NOT_FOUND: "This visit is no longer yours, or was removed.",
  } as Record<string, string>,
  /** Shown in place of the office's own words when they are not in the reader's language. */
  refusedOther: "The office could not take it as it is.",
  remove: "Remove",
  waiting: "Waiting",
  allSent: "All sent",
  allSentText: "Nothing waits on this device. If you lose signal during a visit, what you save waits here.",
  sending: "Sending…",
  sendNow: "Send now",
  /** Beside the Send now button while there is no signal. */
  sendsWithSignal: "It sends when you have signal.",
  removeTitle: (what: string, client: string) => `Remove the ${what.toLowerCase()} for ${client}?`,
  keep: "Keep it",
  removing: "Removing…",
  deleted: "It is deleted from this device",
  deletedText: (what: string, time: string) => `The ${what.toLowerCase()} from ${time} can't be sent again.`,
  officeNeeds: "The office still needs to know",
  officeNeedsText: "Tell the office what happened, so they can record it.",
  nothingElse: "Nothing else changes",
  nothingElseText: "Everything else on this device still sends.",
  /** Toasts: counts only, never a client. */
  sent: (n: number) => `${n} ${n === 1 ? "item" : "items"} sent`,
  sentText: "What this device saved without signal reached the office.",
  refused: (n: number) => (n === 1 ? "1 item was not accepted" : `${n} items were not accepted`),
  refusedText: "Open Waiting to send to see why.",
  /**
   * The sync card (D-66): the sidebar's footer, the phone's top-bar icon and
   * the card under it. A title and a second line per state. Counts and times only.
   */
  sync: {
    sent: "All sent",
    lastSent: (time: string) => `Last sent ${time}`,
    /** All sent, and nothing was ever sent from this device. */
    nothingWaiting: "Nothing waiting",
    waiting: (n: number) => `${n} waiting to send`,
    waitingText: (n: number): string => (n === 1 ? "It sends by itself when you have signal." : "They send by themselves when you have signal."),
    offline: "No signal",
    since: (time: string) => `Since ${time}`,
    saved: (n: number): string => `${n} saved on this device`,
    refused: (n: number) => (n === 1 ? "1 not accepted" : `${n} not accepted`),
    refusedText: "Open to see why, then tell the office.",
    offlineSince: (time: string) => `Offline since ${time}`,
    encrypted: "Saved items are locked so only this app can read them, and cleared once they send.",
  },
  /** A send that failed with an error from the server: nothing was kept, so press again (PLAT-08). */
  failed: "That didn’t go through. Try again.",
  /** A save that cannot wait in the outbox, on a page older than the server (REL-02). */
  updated: "The app was updated. Reload the page, then try again.",
};

const es: typeof en = {
  title: "Por enviar",
  backToToday: "Volver a Hoy",
  kind: {
    check_in: "Llegada",
    check_out: "Salida",
    note: "Nota",
    behavior: "Datos de conducta",
    goals: "Datos de metas",
    log: "Registro de servicio",
    session_check_in: "Llegada a la sesión",
    session_check_out: "Salida de la sesión",
  },
  manualCheckIn: "Llegada registrada a mano",
  stillOffline: "Aún sin conexión. Se envía solo cuando tenga señal.",
  noSignal: "Sin señal",
  noSignalText:
    "Las llegadas, salidas y respuestas de notas se guardan en este dispositivo, cerradas para que solo esta app pueda leerlas. Se envían solas cuando tenga señal.",
  checkedInHere: (time) => `Llegada registrada en este dispositivo: ${time}`,
  locating: "Buscando su ubicación…",
  endVisit: "Terminar visita",
  notAccepted: "No aceptado",
  notAcceptedText: "La oficina no los aceptó. Dígales qué pasó y luego quítelos.",
  noReason: "El servidor lo rechazó",
  refusedFor: {
    FUTURE_TIME: "Su hora es posterior a la hora actual de este teléfono. Revise el reloj del teléfono.",
    TOO_OLD: "Tiene más de 7 días.",
    NOT_FOUND: "Esta visita ya no es suya, o se quitó.",
  },
  refusedOther: "La oficina no pudo aceptarlo así.",
  remove: "Quitar",
  waiting: "Por enviar",
  allSent: "Todo enviado",
  allSentText: "Nada espera en este dispositivo. Si pierde la señal durante una visita, lo que guarde espera aquí.",
  sending: "Enviando…",
  sendNow: "Enviar ahora",
  sendsWithSignal: "Se envía cuando tenga señal.",
  removeTitle: (what, client) => `¿Quitar "${what.toLowerCase()}" de ${client}?`,
  keep: "Conservarlo",
  removing: "Quitando…",
  deleted: "Se borra de este dispositivo",
  deletedText: (what, time) => `"${what}" (${time}) ya no se podrá enviar.`,
  officeNeeds: "La oficina aún necesita saberlo",
  officeNeedsText: "Dígale a la oficina qué pasó para que lo registre.",
  nothingElse: "Nada más cambia",
  nothingElseText: "Todo lo demás en este dispositivo se sigue enviando.",
  sent: (n) => (n === 1 ? "1 elemento enviado" : `${n} elementos enviados`),
  sentText: "Lo que este dispositivo guardó sin señal llegó a la oficina.",
  refused: (n) => (n === 1 ? "1 elemento no fue aceptado" : `${n} elementos no fueron aceptados`),
  refusedText: "Abra Por enviar para ver por qué.",
  sync: {
    sent: "Todo enviado",
    lastSent: (time) => `Último envío ${time}`,
    nothingWaiting: "Nada por enviar",
    waiting: (n) => `${n} por enviar`,
    waitingText: (n) => (n === 1 ? "Se envía solo cuando tenga señal." : "Se envían solos cuando tenga señal."),
    offline: "Sin señal",
    since: (time) => `Desde ${time}`,
    saved: (n) => (n === 1 ? "1 guardado en este dispositivo" : `${n} guardados en este dispositivo`),
    refused: (n) => (n === 1 ? "1 no aceptado" : `${n} no aceptados`),
    refusedText: "Ábralo para ver por qué y luego avise a la oficina.",
    offlineSince: (time) => `Sin conexión desde ${time}`,
    encrypted: "Lo guardado está protegido para que solo esta app lo lea, y se borra cuando se envía.",
  },
  failed: "No se pudo enviar. Inténtelo de nuevo.",
  updated: "La aplicación se actualizó. Vuelva a cargar la página y luego inténtelo de nuevo.",
};

export const outbox = { en, es };
