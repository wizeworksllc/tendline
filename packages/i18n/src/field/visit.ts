// The consultant app's visit words, English and Spanish (VISIT-11): the visit
// screen, its running clock, the behavior tallies and the plan steps.

const en = {
  title: "Visit",
  titleRunning: "Visit in progress",
  backToToday: "Back to Today",
  checkedIn: (time: string) => `checked in ${time}`,
  callCrisisLine: "Call the crisis line",
  writeNote: "Write note",
  endVisit: "End visit",
  late: (ago: string) => `Late · was due ${ago} ago`,
  /** Checked in well before the booking; a late one reads as on Today: home.late. */
  early: (time: string) => `Early · booked for ${time}`,
  /** The location check, with how far: "Checked in 2.4 km from the address". */
  away: (distance: string) => `Checked in ${distance} from the address`,
  startsIn: (wait: string) => `Starts in ${wait}`,
  atFacilityMatches: "At the facility · location matches",
  cardMatches: "Card scanned · location matches",
  supervisorReviews: "Your supervisor reviews this visit.",
  /** The time since check-in, counting up: "Here 3 min", "Here 1 h 5 min". */
  here: (time: string) => `Here ${time}`,
  /** The same, read aloud. */
  sinceCheckIn: (minutes: number) => `${minutes} minutes since check-in`,
  /** VISIT-06: ending the visit with no signal, from the visit screen. */
  offline: {
    endTitle: (client: string) => `End the visit with ${client} with no signal?`,
    kept: "Kept on this phone",
    keptText: "The check-out keeps the time you press it and where you are now.",
    sends: "It sends by itself",
    sendsText: "It goes to the office once the phone has a signal. Until then it waits in the outbox.",
    later: "Miles, expenses and signing wait",
    laterText: "They need a signal. Open the visit again once it has sent.",
    endNow: "End visit now",
    keepGoing: "Keep the visit going",
    ending: "Ending…",
  },
  behavior: {
    title: "Behaviors",
    text: "Tap + each time one happens. Time it while it lasts.",
    /** What the outbox calls waiting tallies. */
    what: "Behavior data",
    saved: "Saved",
    waitingToSend: "Waiting to send",
    notSaved: "Not saved",
    saving: "Saving…",
    stop: (lasted: string) => `Stop · ${lasted}`,
    timed: (lasted: string) => `Timed ${lasted}`,
    timeIt: "Time it",
    oneFewer: (behavior: string) => `One fewer ${behavior}`,
    count: (behavior: string) => `${behavior} count`,
    oneMore: (behavior: string) => `One more ${behavior}`,
  },
  plan: {
    version: (n: number) => `Version ${n}`,
    say: (words: string) => `Say: “${words}”`,
    full: "Full plan",
  },
};

const es: typeof en = {
  title: "Visita",
  titleRunning: "Visita en curso",
  backToToday: "Volver a Hoy",
  checkedIn: (time) => `llegada ${time}`,
  callCrisisLine: "Llamar a la línea de crisis",
  writeNote: "Escribir nota",
  endVisit: "Terminar visita",
  late: (ago) => `Tarde · debía empezar hace ${ago}`,
  early: (time) => `Temprano · programada a las ${time}`,
  away: (distance) => `Llegada a ${distance} de la dirección`,
  startsIn: (wait) => `Empieza en ${wait}`,
  atFacilityMatches: "En el centro · la ubicación coincide",
  cardMatches: "Tarjeta escaneada · la ubicación coincide",
  supervisorReviews: "Su supervisor revisa esta visita.",
  here: (time) => `Lleva ${time} aquí`,
  sinceCheckIn: (minutes) => `${minutes} minutos desde la llegada`,
  offline: {
    endTitle: (client) => `¿Terminar la visita con ${client} sin señal?`,
    kept: "Se guarda en este teléfono",
    keptText: "La salida guarda la hora en que la toca y dónde está ahora.",
    sends: "Se envía sola",
    sendsText: "Llega a la oficina cuando el teléfono tenga señal. Mientras tanto espera en Por enviar.",
    later: "Millas, gastos y firma esperan",
    laterText: "Necesitan señal. Abra la visita otra vez cuando se haya enviado.",
    endNow: "Terminar visita ahora",
    keepGoing: "Seguir con la visita",
    ending: "Terminando…",
  },
  behavior: {
    title: "Conductas",
    text: "Toque + cada vez que ocurra. Mida el tiempo mientras dure.",
    what: "Datos de conducta",
    saved: "Guardado",
    waitingToSend: "Por enviar",
    notSaved: "No guardado",
    saving: "Guardando…",
    stop: (lasted) => `Parar · ${lasted}`,
    timed: (lasted) => `Tiempo: ${lasted}`,
    timeIt: "Medir tiempo",
    oneFewer: (behavior) => `Uno menos: ${behavior}`,
    count: (behavior) => `Conteo: ${behavior}`,
    oneMore: (behavior) => `Uno más: ${behavior}`,
  },
  plan: {
    version: (n) => `Versión ${n}`,
    say: (words) => `Diga: “${words}”`,
    full: "Plan completo",
  },
};

export const visit = { en, es };
