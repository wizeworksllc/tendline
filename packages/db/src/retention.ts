// Q-14, CLIENT-06: the day a discharged client's records may be disposed of. The
// API's retention page and the worker's notice read it the same way, so the
// Owner is told about exactly the records the page lists as due.
import { sql } from "drizzle-orm";
import { RETENTION_DEFAULTS } from "@tendline/contracts";

/** The agency's rules as one row (y, minor_age), the defaults when it has no settings row yet. */
const RULES = sql`(select coalesce(max(retention_years), ${RETENTION_DEFAULTS.years}::int) as y,
  coalesce(max(retention_minor_age), ${RETENTION_DEFAULTS.minorAge}::int) as minor_age from app.agency_settings)`;

/**
 * Discharged clients with their keep-until day: the later of discharge plus the
 * years, and the day the client reaches the age. Columns: id, first_name,
 * last_name, discharged_at, keep_until, records_hold.
 */
export const RETAINED_CLIENTS = sql`(
  select k.id, k.first_name, k.last_name, k.discharged_at, k.records_hold,
    greatest(k.discharged_at + make_interval(years => r.y), k.dob + make_interval(years => r.minor_age))::date as keep_until
  from app.clients k cross join ${RULES} r
  where k.status = 'discharged' and k.discharged_at is not null)`;
