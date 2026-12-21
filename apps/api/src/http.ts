import type { Context } from "hono";
import { cleanZone, TIME_ZONE_HEADER, type StaffRole } from "@tendline/contracts";
import type { SupportGrant } from "./support.ts";

export type Env = {
  Variables: {
    tenantId: string;
    /** The address the request came to, which named the agency: for what the agency shows to the public, such as its language. */
    host: string;
    userId: string | null;
    /** PLAT-01: the signed-in person's roles. Every role when local dev or a test acts as nobody. */
    roles: readonly StaffRole[];
    /** VISIT-06: set only on an offline action the sync route replays: when it happened, on the server's clock. */
    replayAt: Date | null;
    /** TEN-10: a Tendline operator under a running support grant, not a staff member. userId is null then. */
    support: SupportGrant | null;
  };
};

export const fail = (c: Context, status: 400 | 401 | 403 | 404 | 409 | 429 | 503, code: string, message: string) =>
  c.json({ error: { code, message } }, status);

/** D-26: the zone of the device behind this request, from the header each app sends. Null: the agency's. */
export const zoneOf = (c: Context) => cleanZone(c.req.header(TIME_ZONE_HEADER));

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The Postgres error code, which Drizzle wraps as the error's cause. */
export const pgCode = (e: unknown) =>
  e instanceof Error && typeof e.cause === "object" && e.cause !== null && "code" in e.cause ? e.cause.code : null;

/** The table a Postgres error is about, for a change that writes to more than one. */
export const pgTable = (e: unknown) =>
  e instanceof Error && typeof e.cause === "object" && e.cause !== null && "table_name" in e.cause ? e.cause.table_name : null;
