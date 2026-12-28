import { LOG_KEYS, STANDARD_LOG_FIELDS, type ClientService, type NoteField, type ServiceLogLocation, type VisitSummary } from "@tendline/contracts";
import type { Lang } from "./index.ts";
import { terms } from "./terms.ts";

const names: Record<Lang, Record<"performed" | "details", string>> = {
  en: { performed: "Services performed", details: "Additional details" },
  es: { performed: "Servicios realizados", details: "Detalles adicionales" },
};

const template: Record<Lang, { label: string; version: (n: number) => string; standard: string; newer: (n: number) => string; keeps: (n: number) => string; keepsStandard: string }> = {
  en: { label: "Log template:", version: (n) => `version ${n}`, standard: "standard form", newer: (n) => `Version ${n} is newer.`, keeps: (n) => `This log keeps version ${n}.`, keepsStandard: "This log keeps the standard form." },
  es: { label: "Plantilla del registro:", version: (n) => `versión ${n}`, standard: "formulario estándar", newer: (n) => `La versión ${n} es más nueva.`, keeps: (n) => `Este registro conserva la versión ${n}.`, keepsStandard: "Este registro conserva el formulario estándar." },
};

/** VISIT-34: the template behind a service log: "Log template:", then "Behavior consulting (version 2)". `kept` when the template has changed since the log was submitted. */
export function logTemplateText({ kind, version, newest }: { kind: ClientService | null; version: number; newest: number }, lang: Lang): { label: string; name: string; kept: string | null } {
  const w = template[lang];
  const at = version ? w.version(version) : w.standard;
  return {
    label: w.label,
    name: kind ? `${terms(lang).serviceLong[kind]} (${at})` : at.charAt(0).toUpperCase() + at.slice(1),
    kept: newest > version ? `${w.newer(newest)} ${version ? w.keeps(version) : w.keepsStandard}` : null,
  };
}

/** VISIT-28: a service log field's label. The two standard fields read in the reader's language; one the office wrote reads as written. */
export function logFieldLabel(f: Pick<NoteField, "key" | "label">, lang: Lang): string {
  if (f.key === LOG_KEYS.performed) return names[lang].performed;
  return f.key === LOG_KEYS.details && f.label === STANDARD_LOG_FIELDS[1].label ? names[lang].details : f.label;
}

/** VISIT-26, VISIT-29: where the service was, in one line: "Community Outing: Woodward Park, Fresno". */
export const logPlaceText = (l: ServiceLogLocation, lang: Lang): string => l.facility?.name ?? [terms(lang).serviceLogPlace[l.place], l.detail].filter(Boolean).join(": ");

/** D-170: where a visit is or was: its exact location, or, for one booked before there was one, what was booked. */
export const visitPlaceText = (v: Pick<VisitSummary, "serviceLogLocation" | "location">, lang: Lang): string => (v.serviceLogLocation ? logPlaceText(v.serviceLogLocation, lang) : terms(lang).visitLocation[v.location]);
