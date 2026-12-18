// The consultant app's task words, English and Spanish (TASK-04).

const en = {
  title: "My tasks",
  backToMe: "Back to Me",
  backToTasks: "Back to My tasks",
  lede: "Things the office or your BCBA asked you to do, soonest first.",
  none: "No tasks for you",
  noneText: "When someone gives you a task, it shows here and on Me.",
  doneTitle: "Done lately",
  meLine: (overdue: number, today: number, open: number) =>
    overdue ? `${overdue} overdue` : today ? `${today} due today` : open ? `${open} to do` : "Nothing to do",
  due: (day: string) => `Due ${day}`,
  from: "From",
  client: "Individual",
  repeats: "Repeats",
  notes: "Notes",
  crisisFollowUp: "Crisis call follow-up",
  hiddenClient: "An individual you don't see",
  doneNote: "Note",
  doneNoteHint: "How it went, if the next person needs to know.",
  markDone: "Mark done",
  marking: "Saving…",
  nextOne: (day: string) => `The next one is made for ${day}.`,
  doneOn: (when: string) => `Done ${when}`,
  notSaved: "That was not saved. Try again.",
  notFound: "Not found",
  notFoundText: "The task was removed, or it is no longer yours to see.",
};

const es: typeof en = {
  title: "Mis tareas",
  backToMe: "Volver a Yo",
  backToTasks: "Volver a Mis tareas",
  lede: "Lo que la oficina o su BCBA le pidió hacer, lo más próximo primero.",
  none: "No tiene tareas",
  noneText: "Cuando alguien le dé una tarea, aparecerá aquí y en Yo.",
  doneTitle: "Hechas hace poco",
  meLine: (overdue, today, open) =>
    overdue ? `${overdue} ${overdue === 1 ? "vencida" : "vencidas"}` : today ? `${today} para hoy` : open ? `${open} por hacer` : "Nada por hacer",
  due: (day) => `Vence ${day}`,
  from: "De",
  client: "Persona",
  repeats: "Se repite",
  notes: "Notas",
  crisisFollowUp: "Seguimiento de llamada de crisis",
  hiddenClient: "Una persona que usted no ve",
  doneNote: "Nota",
  doneNoteHint: "Cómo resultó, si la siguiente persona necesita saberlo.",
  markDone: "Marcar hecha",
  marking: "Guardando…",
  nextOne: (day) => `La siguiente se crea para el ${day}.`,
  doneOn: (when) => `Hecha ${when}`,
  notSaved: "No se guardó. Intente de nuevo.",
  notFound: "No se encontró",
  notFoundText: "La tarea se quitó o ya no le corresponde verla.",
};

export const tasks = { en, es };
