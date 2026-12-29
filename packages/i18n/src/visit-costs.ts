// EXP-01 to EXP-03 (D-164): a service log's miles and expenses, the same words
// in the office and the consultant app. Names arrive already as that app shows them.
import type { VisitTrip } from "@tendline/contracts";
import { fieldFormat } from "./field/format.ts";
import type { Lang } from "./index.ts";

const en = {
  title: "Miles and expenses",
  /** D-175: the agency does not pay for miles. */
  expensesOnly: "Expenses",
  none: "None yet",
  nothing: "None",
  addMiles: "Add miles",
  changeMiles: "Change miles",
  deleteMiles: "Delete miles",
  addExpense: "Add expense",
  changeExpense: "Change expense",
  changeOne: (what: string) => `Change: ${what}`,
  deleteOne: (what: string) => `Delete: ${what}`,
  miles: (n: string, one: boolean) => `${n} ${one ? "mile" : "miles"}`,
  byRoad: { home: "From home, by road", from: (place: string) => `From ${place}, by road`, typed: "Typed by hand" },
  lessCommute: (miles: string) => `less ${miles} for the usual commute`,
  workedOut: (miles: string) => `Worked out: ${miles}`,
  changed: (miles: string, reason: string) => `Worked out: ${miles}. Changed: “${reason}”`,
  /** The agency pays from the first visit of the day on. */
  firstVisit: "This is the first visit of the day. The agency pays miles from here on.",
  noRoad: "The road distance could not be worked out. Add the miles.",
  officeChecks: "The office checks this change.",
  milesLabel: "Miles",
  weWorkedOut: (miles: string) => `We worked out ${miles}, by road.`,
  weWorkedOutLess: (miles: string, commute: string) => `We worked out ${miles}, by road, less ${commute} for the usual commute.`,
  wholeDrive: "Type the whole drive. The usual commute comes off it.",
  milesRange: "Enter the miles, from 0.1 to 500",
  why: "Why is it different?",
  sayWhy: "Say why the miles are different",
  pays: "Pays",
  whatFor: "What for",
  choose: "Choose",
  chooseCategory: "Choose what the expense was for",
  amount: "Amount",
  amountFormat: "Enter the amount in dollars and cents, for example 12.50",
  amountMost: "One expense can be at most $1,000",
  note: "Note",
  optional: "(optional)",
  whatItWas: "What it was for",
  sayWhat: "Say what the expense was for",
  receipt: "Receipt",
  noReceipt: "No receipt",
  addReceipt: "Add receipt",
  removeReceipt: "Remove the receipt",
  sending: "Sending the receipt",
  cancel: "Cancel",
  add: "Add",
  done: "Done",
  save: "Save",
  delete: "Delete",
  askMiles: "Delete these miles?",
  askExpense: "Delete this expense?",
  withReceipt: (what: string) => `${what}. Its receipt is deleted too.`,
  only: (what: string) => `${what}.`,
  notSaved: "This was not saved. Check the connection and try again.",
  someNotSaved: (why: string) => `The log is saved, but not all of its miles and expenses. ${why}`,
  goesBack: "This log is approved. If you change these, it goes back to review.",
  paid: "This visit is in a payroll file, so these can’t change.",
  paidSession: "This session is in a payroll file, so its miles can’t change.",
};

const es: typeof en = {
  title: "Millas y gastos",
  expensesOnly: "Gastos",
  none: "Ninguno todavía",
  nothing: "Ninguno",
  addMiles: "Agregar millas",
  changeMiles: "Cambiar millas",
  deleteMiles: "Eliminar millas",
  addExpense: "Agregar gasto",
  changeExpense: "Cambiar gasto",
  changeOne: (what) => `Cambiar: ${what}`,
  deleteOne: (what) => `Eliminar: ${what}`,
  miles: (n, one) => `${n} ${one ? "milla" : "millas"}`,
  byRoad: { home: "Desde casa, por carretera", from: (place) => `Desde ${place}, por carretera`, typed: "Escritas a mano" },
  lessCommute: (miles) => `menos ${miles} del trayecto habitual`,
  workedOut: (miles) => `Calculadas: ${miles}`,
  changed: (miles, reason) => `Calculadas: ${miles}. Cambiadas: “${reason}”`,
  firstVisit: "Es la primera visita del día. La agencia paga las millas desde aquí.",
  noRoad: "No se pudo calcular la distancia por carretera. Agregue las millas.",
  officeChecks: "La oficina revisa este cambio.",
  milesLabel: "Millas",
  weWorkedOut: (miles) => `Calculamos ${miles}, por carretera.`,
  weWorkedOutLess: (miles, commute) => `Calculamos ${miles}, por carretera, menos ${commute} del trayecto habitual.`,
  wholeDrive: "Escriba todo el recorrido. Se le resta el trayecto habitual.",
  milesRange: "Escriba las millas, de 0.1 a 500",
  why: "¿Por qué son diferentes?",
  sayWhy: "Diga por qué las millas son diferentes",
  pays: "Paga",
  whatFor: "Para qué",
  choose: "Elegir",
  chooseCategory: "Elija para qué fue el gasto",
  amount: "Monto",
  amountFormat: "Escriba el monto en dólares y centavos, por ejemplo 12.50",
  amountMost: "Un gasto puede ser de $1,000 como máximo",
  note: "Nota",
  optional: "(opcional)",
  whatItWas: "Para qué fue",
  sayWhat: "Diga para qué fue el gasto",
  receipt: "Recibo",
  noReceipt: "Sin recibo",
  addReceipt: "Agregar recibo",
  removeReceipt: "Quitar el recibo",
  sending: "Enviando el recibo",
  cancel: "Cancelar",
  add: "Agregar",
  done: "Listo",
  save: "Guardar",
  delete: "Eliminar",
  askMiles: "¿Eliminar estas millas?",
  askExpense: "¿Eliminar este gasto?",
  withReceipt: (what) => `${what}. También se elimina su recibo.`,
  only: (what) => `${what}.`,
  notSaved: "No se guardó. Revise la conexión e intente de nuevo.",
  someNotSaved: (why) => `El registro se guardó, pero no todas sus millas y gastos. ${why}`,
  goesBack: "Este registro está aprobado. Si cambia esto, vuelve a revisión.",
  paid: "Esta visita está en un archivo de nómina, así que esto no puede cambiar.",
  paidSession: "Esta sesión está en un archivo de nómina, así que sus millas no pueden cambiar.",
};

export type VisitCostWords = typeof en;
export const visitCostWords = (lang: Lang): VisitCostWords => (lang === "es" ? es : en);

/** "12.7 miles". */
export function milesText(n: number, lang: Lang): string {
  return visitCostWords(lang).miles(fieldFormat(lang).number(n, 1), n === 1);
}

/** The heading over a visit's costs. Without miles to add or to show, they are only expenses (D-175). */
export const visitCostsTitle = (v: { milesPaid: boolean; trip?: Pick<VisitTrip, "claimedMiles"> | null }, lang: Lang): string => {
  const w = visitCostWords(lang);
  return v.milesPaid || v.trip?.claimedMiles ? w.title : w.expensesOnly;
};

/** The small line under the miles: where the drive began, or what was worked out when other miles are claimed. `from`: the individual or facility before, as this app names it. */
export function milesSource(trip: Pick<VisitTrip, "from" | "roadMiles" | "calculatedMiles" | "commuteMiles"> | null, claimed: number, reason: string | null, from: string | null, lang: Lang): string {
  const w = visitCostWords(lang);
  if (!trip || trip.calculatedMiles === null) return trip && trip.commuteMiles > 0 ? `${w.byRoad.typed}, ${w.lessCommute(milesText(trip.commuteMiles, lang))}` : w.byRoad.typed;
  if (claimed !== trip.calculatedMiles) return reason ? w.changed(milesText(trip.calculatedMiles, lang), reason) : w.workedOut(milesText(trip.calculatedMiles, lang));
  const route = trip.from === "home" || !from ? w.byRoad.home : w.byRoad.from(from);
  return trip.commuteMiles > 0 ? `${route}, ${w.lessCommute(milesText(trip.commuteMiles, lang))}` : route;
}
