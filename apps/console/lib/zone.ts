// D-26: the reader's device zone, from the cookie each page keeps up to date
// (TimeZone in the root layout). The API writes times on this clock.
import { cookies } from "next/headers";
import { cleanZone, TIME_ZONE_COOKIE } from "@tendline/contracts";

/** The cookie holds a bare IANA name: its characters need no escaping in a cookie. */
export async function readerZone(): Promise<string | null> {
  return cleanZone((await cookies()).get(TIME_ZONE_COOKIE)?.value);
}
