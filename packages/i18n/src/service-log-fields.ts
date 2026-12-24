import { LOG_KEYS, STANDARD_LOG_FIELDS, type NoteField, type ServiceLogLocation } from "@tendline/contracts";
import type { Lang } from "./index.ts";
import { terms } from "./terms.ts";

const names: Record<Lang, Record<"performed" | "details", string>> = {
  en: { performed: "Services performed", details: "Additional details" },
  es: { performed: "Servicios realizados", details: "Detalles adicionales" },
};

/** VISIT-28: a service log field's label. The two standard fields read in the reader's language; one the office wrote reads as written. */
export function logFieldLabel(f: Pick<NoteField, "key" | "label">, lang: Lang): string {
  if (f.key === LOG_KEYS.performed) return names[lang].performed;
  return f.key === LOG_KEYS.details && f.label === STANDARD_LOG_FIELDS[1].label ? names[lang].details : f.label;
}

/** VISIT-26, VISIT-29: where the service was, in one line: "Community Outing: Woodward Park, Fresno". */
export const logPlaceText = (l: ServiceLogLocation, lang: Lang): string => l.facility?.name ?? [terms(lang).serviceLogPlace[l.place], l.detail].filter(Boolean).join(": ");
