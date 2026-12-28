// D-26: the reader's device zone, from the cookie each page keeps up to date
// (TimeZone in the root layout). Server code asks the API for times on this
// clock, and works out "today" on it. Missing: the first page a device ever
// loads, which is drawn again as soon as the cookie is set.
import { cookies } from "next/headers";
import { cleanZone, TIME_ZONE_COOKIE } from "@tendline/contracts";

/** The cookie holds a bare IANA name: its characters need no escaping in a cookie. */
export async function readerZone(): Promise<string | null> {
  return cleanZone((await cookies()).get(TIME_ZONE_COOKIE)?.value);
}

/** Now as YYYY-MM-DDTHH:MM on the reader's clock, to hold against a booked time. */
export async function readerNow(): Promise<string> {
  const zone = await readerZone();
  return new Date().toLocaleString("sv-SE", { ...(zone ? { timeZone: zone } : {}), dateStyle: "short", timeStyle: "short" }).replace(" ", "T");
}

/** Today as YYYY-MM-DD on the reader's clock. */
export async function readerToday(): Promise<string> {
  const zone = await readerZone();
  return new Date().toLocaleDateString("en-CA", zone ? { timeZone: zone } : undefined);
}
