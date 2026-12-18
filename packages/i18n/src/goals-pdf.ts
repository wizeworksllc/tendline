import type { Lang } from "./index.ts";

/** The fixed words printed on a goal data PDF (GOAL-05), in the reader's language. Goal names print as written. */
export interface GoalsPdfWords {
  /** The document's title, and the browser tab's: never the client. */
  title: string;
  client: string;
  uci: string;
  period: string;
  measure: string;
  method: string;
  service: string;
  target: string;
  status: string;
  /** "80 or more", "2 or fewer". */
  targetLine: (target: string, direction: "at_least" | "at_most") => string;
  metAfter: (n: number) => string;
  noData: string;
  changes: string;
  values: string;
  day: string;
  value: string;
  printed: (day: string) => string;
  page: (n: number, of: number) => string;
  /** GOAL-05: the CSV's columns. */
  csv: { goal: string; method: string; service: string; target: string; direction: string; day: string; value: string; of: string; status: string };
}

const words: Record<Lang, GoalsPdfWords> = {
  en: {
    title: "Goal data",
    client: "Client",
    uci: "UCI",
    period: "Period",
    measure: "Measured",
    method: "Method",
    service: "Service",
    target: "Target",
    status: "Status",
    targetLine: (target, direction) => (direction === "at_least" ? `${target} or more` : `${target} or fewer`),
    metAfter: (n) => (n === 1 ? "Met after 1 visit at the target" : `Met after ${n} visits in a row at the target`),
    noData: "No data in this period.",
    changes: "Changes",
    values: "Values",
    day: "Day",
    value: "Value",
    printed: (day) => `Printed ${day}`,
    page: (n, of) => `Page ${n} of ${of}`,
    csv: { goal: "Goal", method: "Method", service: "Service", target: "Target", direction: "Reached when", day: "Day", value: "Value", of: "Out of", status: "Status" },
  },
  es: {
    title: "Datos de metas",
    client: "Cliente",
    uci: "UCI",
    period: "Período",
    measure: "Se mide",
    method: "Método",
    service: "Servicio",
    target: "Meta",
    status: "Estado",
    targetLine: (target, direction) => (direction === "at_least" ? `${target} o más` : `${target} o menos`),
    metAfter: (n) => (n === 1 ? "Se cumple tras 1 visita en la meta" : `Se cumple tras ${n} visitas seguidas en la meta`),
    noData: "Sin datos en este período.",
    changes: "Cambios",
    values: "Valores",
    day: "Día",
    value: "Valor",
    printed: (day) => `Impreso el ${day}`,
    page: (n, of) => `Página ${n} de ${of}`,
    csv: { goal: "Meta", method: "Método", service: "Servicio", target: "Meta numérica", direction: "Se alcanza", day: "Día", value: "Valor", of: "De", status: "Estado" },
  },
};

export const goalsPdfWords = (lang: Lang): GoalsPdfWords => words[lang];
