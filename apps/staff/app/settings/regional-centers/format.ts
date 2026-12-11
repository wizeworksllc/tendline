// Words and numbers for the Regional Centers screens (PLAT-07).
import type { InvoiceMethod } from "@tendline/contracts";
import { LOCALES, staffWords, terms, type Lang } from "@tendline/i18n";

/** "Fresno, Kings and Tulare", in the reader's language. */
export const counties = (names: string[], lang: Lang) => new Intl.ListFormat(LOCALES[lang], { style: "long", type: "conjunction" }).format(names);

/** "Monthly invoice through DDS eBilling for Fresno, Kings and Tulare counties" */
export function invoiceLine(method: InvoiceMethod, names: string[], lang: Lang) {
  const long = terms(lang).invoiceMethodLong[method];
  if (!names.length) return long;
  return staffWords(lang).settings.centers.invoiceFor(long, counties(names, lang), names.length === 1);
}
