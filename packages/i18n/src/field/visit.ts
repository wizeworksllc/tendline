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
  startsIn: (wait: string) => `Starts in ${wait}`,
  atFacilityMatches: "At the facility · location matches",
  cardMatches: "Card scanned · location matches",
  supervisorReviews: "Your supervisor reviews this visit.",
  /** The running clock's spoken label. */
  sinceCheckIn: (minutes: number) => `${minutes} minutes since check-in`,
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
    version: (n: number) => `Plan v${n}`,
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
  startsIn: (wait) => `Empieza en ${wait}`,
  atFacilityMatches: "En el centro · la ubicación coincide",
  cardMatches: "Tarjeta escaneada · la ubicación coincide",
  supervisorReviews: "Su supervisor revisa esta visita.",
  sinceCheckIn: (minutes) => `${minutes} minutos desde la llegada`,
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
    version: (n) => `Plan v${n}`,
    say: (words) => `Diga: “${words}”`,
    full: "Plan completo",
  },
};

export const visit = { en, es };
