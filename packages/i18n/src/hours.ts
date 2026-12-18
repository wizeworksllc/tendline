// The words for availability (SCHED-03, SCHED-04), shared by the staff app
// and the consultant app, English and Spanish. Day names come from terms();
// times arrive already formatted.
import type { Lang } from "./index.ts";

const en = {
  /** SCHED-03, SCHED-04: the editor for a week of times (@tendline/ui/week-hours). */
  editor: {
    legend: "Times in the week",
    day: "Day",
    from: "From",
    to: "To",
    kind: "Kind",
    add: "Add time",
    remove: (day: string, from: string, to: string) => `Remove ${day}, ${from} to ${to}`,
    empty: "No times yet. With none, booking checks nothing.",
    agencyTime: (zone: string) => `Times are on the agency's clock (${zone}).`,
    endsBeforeStart: "Each time must end after it starts.",
  },
  /** SCHED-03: a person's hours. */
  staff: {
    title: "Hours they can work",
    mine: "My hours",
    mineText: "The office books your visits inside these hours. Booking outside them asks first.",
    edit: "Edit hours",
    editTitle: "Hours they can work",
    editText: "Visits booked outside these hours ask first. Leave it empty to check nothing.",
    none: "Not set. Visits can be booked at any time.",
    save: "Save hours",
    saved: "Hours saved",
    failed: "Your hours could not be saved. Check each time ends after it starts, then save again.",
    meLine: (n: number) => (n === 0 ? "Not set" : `${n} ${n === 1 ? "time" : "times"} a week`),
  },
  /** SCHED-04: a client's times. */
  client: {
    title: "Times that suit",
    edit: "Edit times",
    editTitle: "Times for this client",
    editText: "Times that suit them, and times to avoid. Booking outside the times that suit, or inside one to avoid, asks first.",
    none: "Not set. Visits can be booked at any time.",
    suits: "Suits",
    avoid: "Avoid",
  },
};

export type HoursWords = typeof en;

const es: HoursWords = {
  editor: {
    legend: "Horarios de la semana",
    day: "Día",
    from: "Desde",
    to: "Hasta",
    kind: "Tipo",
    add: "Agregar horario",
    remove: (day, from, to) => `Quitar ${day}, de ${from} a ${to}`,
    empty: "Aún no hay horarios. Sin ninguno, al programar no se revisa nada.",
    agencyTime: (zone) => `Los horarios están en la hora de la agencia (${zone}).`,
    endsBeforeStart: "Cada horario debe terminar después de empezar.",
  },
  staff: {
    title: "Horas en que puede trabajar",
    mine: "Mis horas",
    mineText: "La oficina programa sus visitas dentro de estas horas. Programar fuera de ellas pregunta primero.",
    edit: "Editar horas",
    editTitle: "Horas en que puede trabajar",
    editText: "Las visitas programadas fuera de estas horas preguntan primero. Déjelo vacío para no revisar nada.",
    none: "Sin definir. Se pueden programar visitas a cualquier hora.",
    save: "Guardar horas",
    saved: "Horas guardadas",
    failed: "No se pudieron guardar sus horas. Revise que cada horario termine después de empezar y guarde de nuevo.",
    meLine: (n) => (n === 0 ? "Sin definir" : `${n} ${n === 1 ? "horario" : "horarios"} por semana`),
  },
  client: {
    title: "Horarios que le convienen",
    edit: "Editar horarios",
    editTitle: "Horarios de este cliente",
    editText: "Horarios que le convienen y horarios que evitar. Programar fuera de los que le convienen, o dentro de uno que evitar, pregunta primero.",
    none: "Sin definir. Se pueden programar visitas a cualquier hora.",
    suits: "Le conviene",
    avoid: "Evitar",
  },
};

/** The availability words in `lang`. */
export const hoursWords = (lang: Lang): HoursWords => (lang === "es" ? es : en);
