// The consultant app's task words, English and Spanish (TASK-04).

const en = {
  title: "My tasks",
  backToTasks: "Back to My tasks",
  lede: "Things the office or your BCBA asked you to do, soonest first.",
  tabs: "Which tasks",
  /** made: tasks this person gave someone else. */
  tab: { todo: "To do", done: "Done", made: "Made by me" },
  noneIn: { todo: "No tasks for you", done: "Nothing done yet", made: "You gave nobody a task" },
  noneTextIn: {
    todo: "When someone gives you a task, it shows here.",
    done: "A task you finish moves here.",
    made: "A task you give a colleague shows here until it is done.",
  },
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
  backToTasks: "Volver a Mis tareas",
  lede: "Lo que la oficina o su BCBA le pidió hacer, lo más próximo primero.",
  tabs: "Qué tareas",
  tab: { todo: "Por hacer", done: "Hechas", made: "Creadas por mí" },
  noneIn: { todo: "No tiene tareas", done: "Aún no hay tareas hechas", made: "No le ha dado tareas a nadie" },
  noneTextIn: {
    todo: "Cuando alguien le dé una tarea, aparecerá aquí.",
    done: "Una tarea que termina pasa aquí.",
    made: "Una tarea que le da a un colega aparece aquí hasta que esté hecha.",
  },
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
