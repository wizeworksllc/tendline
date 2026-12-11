// D-26: the reader's device zone, from the cookie each page keeps up to date
// (TimeZone in the root layout). Server code asks the API for times on this
// clock, and works out "today" on it. Missing: the first page a device ever
// loads, which is drawn again as soon as the cookie is set.
import { cookies } from "next/headers";
import { cleanZone, TIME_ZONE_COOKIE } from "@tendline/contracts";
import { staffWords, type Lang } from "@tendline/i18n";

/** The cookie holds a bare IANA name: its characters need no escaping in a cookie. */
export async function readerZone(): Promise<string | null> {
  return cleanZone((await cookies()).get(TIME_ZONE_COOKIE)?.value);
}

/** Today as YYYY-MM-DD on the reader's clock. */
export async function readerToday(): Promise<string> {
  const zone = await readerZone();
  return new Date().toLocaleDateString("en-CA", zone ? { timeZone: zone } : undefined);
}

/** The clock's name for a spreadsheet heading. With no cookie the API used the agency's zone. */
export async function zoneLabel(lang: Lang): Promise<string> {
  return (await readerZone()) ?? staffWords(lang).shared.agencyTime;
}
