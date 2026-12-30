// AUTH-08 (D-171): every authorization in one list for the office, its spreadsheet, and one of them whole.
// Reading only: adding, new terms and renewal requests are under /clients/:id/authorizations.
// Row-level security keeps a BCBA to their own individuals.
import { Hono, type Context } from "hono";
import { asc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { auditEvents, authorizations, clients, regionalCenters, staff, vendorServices, withTenant, type Db, type Tx } from "@tendline/db";
import {
  AUTH_ENDING_ALERT_DAYS,
  AUTH_UNITS_LOW_SHARE,
  AUTHORIZATION_LIST_QUERY,
  authorizationMark,
  listsAuthorizations,
  needsRenewalRequest,
  pickAuthorizations,
  roleCan,
  VISIT_PAYABLE_STATUSES,
  type AuthorizationDetail,
  type AuthorizationList,
  type AuthorizationListQuery,
  type AuthorizationRow,
  type ServiceUnit,
  type VisitStatus,
} from "@tendline/contracts";
import { unitsFor } from "@tendline/domain";
import { audit } from "./audit.ts";
import { agencyToday } from "./billing.ts";
import { authorizationsOfClient } from "./clients.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayOf, local, minutesApart, split } from "./time.ts";
import { cell, LATE_AFTER } from "./visits.ts";
import { unitsLeftIn, unitsPeriodOf, unitsUsedIn } from "./units.ts";

const NOT_FOUND = "No authorization with that ID";
const REFUSED = "Your role can't open the list of authorizations";
/** Visits in the panel. */
const NEWEST = 3;

/** AUTH-04: it still runs, for an active individual, and nothing later is on file for the same service. The same rule as the alerts. */
const LIVE = sql`${authorizations.status} <> 'ended' and ${authorizations.endDate} >= current_date and ${clients.status} = 'active'
  and not exists (select 1 from app.authorizations n where n.client_id = ${authorizations.clientId} and n.vendor_service_id = ${authorizations.vendorServiceId}
    and n.status <> 'ended' and n.start_date > ${authorizations.startDate})`;

function rowsOf(tx: Tx, where?: SQL): Promise<AuthorizationRow[]> {
  return tx
    .select({
      id: authorizations.id,
      number: authorizations.number,
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci },
      bcba: { id: staff.id, name: staff.name },
      center: { id: regionalCenters.id, name: regionalCenters.name, shortName: regionalCenters.shortName },
      service: { name: vendorServices.name, unit: vendorServices.unit, kind: vendorServices.kind },
      startDate: authorizations.startDate,
      endDate: authorizations.endDate,
      unitsAuthorized: authorizations.unitsAuthorized,
      unitsApproved: authorizations.unitsApproved,
      // D-177: this month's when its center writes units for each month.
      unitsUsed: unitsUsedIn(authorizations.id),
      unitsPeriod: unitsPeriodOf(authorizations.vendorServiceId),
      status: authorizations.status,
      renewalRequestedOn: dayOf(authorizations.renewalRequestedAt),
      open: sql<boolean>`${authorizations.status} <> 'ended' and ${authorizations.endDate} >= current_date`,
      ending: sql<boolean>`(${LIVE} and ${authorizations.endDate} <= current_date + ${AUTH_ENDING_ALERT_DAYS}::int)`,
      low: sql<boolean>`(${LIVE} and ${unitsLeftIn(authorizations.id)} < ${authorizations.unitsApproved} * ${AUTH_UNITS_LOW_SHARE}::numeric)`,
    })
    .from(authorizations)
    .innerJoin(clients, eq(clients.id, authorizations.clientId))
    .innerJoin(regionalCenters, eq(regionalCenters.id, clients.regionalCenterId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .leftJoin(staff, eq(staff.id, clients.bcbaId))
    .where(sql`not exists (select 1 from app.authorizations n where n.supersedes_id = ${authorizations.id}) and ${where ?? sql`true`}`)
    .orderBy(asc(authorizations.endDate), asc(clients.lastName), asc(clients.firstName), asc(authorizations.number));
}

/** NAV-06: what the sidebar counts for those who can ask for a renewal, or whose individuals they are. */
export const authorizationsToRenew = async (tx: Tx) => (await rowsOf(tx, LIVE)).filter(needsRenewalRequest).length;

/** AUTH-04: what still runs, ends within this many days and has nothing later on file, what ends first on top. */
export const authorizationsEnding = (tx: Tx, days: number) => rowsOf(tx, sql`${LIVE} and ${authorizations.endDate} <= current_date + ${days}::int`);

/** VISIT-01: the authorizations these individuals' visits count on today. */
export const authorizationsNow = (tx: Tx, clientIds: readonly string[]) =>
  clientIds.length ? rowsOf(tx, sql`${authorizations.status} <> 'ended' and current_date between ${authorizations.startDate} and ${authorizations.endDate} and ${inArray(authorizations.clientId, [...clientIds])}`) : Promise.resolve([]);

export function authorizationsCsv(items: readonly AuthorizationRow[], today: string): string {
  const head = ["Last name", "First name", "UCI", "BCBA", "Regional Center", "Service", "Unit", "Authorization", "Start date", "End date", "Units authorized", "Units approved", "Units used", "Units left", "Status", "Renewal requested"];
  const lines = items.map((a) =>
    [a.client.lastName, a.client.firstName, a.client.uci, a.bcba?.name ?? null, a.center.shortName ?? a.center.name, a.service.name, a.service.unit, a.number, a.startDate, a.endDate, a.unitsAuthorized, a.unitsApproved, a.unitsUsed, Math.max(0, a.unitsApproved - a.unitsUsed), authorizationMark(a, today), a.renewalRequestedOn]
      .map(cell)
      .join(","),
  );
  // Excel reads a UTF-8 CSV correctly only with the byte order mark.
  return `\uFEFF${[head.join(","), ...lines].join("\r\n")}\r\n`;
}

interface VisitRow extends Record<string, unknown> {
  id: string; start: string; check_out: string | null; units: string | null; minutes: number | null; status: VisitStatus; late: boolean;
}
/** Visits of every version of it: changing the terms leaves the billed ones on the old version (AUTH-07). */
const visitsOf = (tx: Tx, id: string) =>
  tx.execute<VisitRow>(sql`
    with recursive chain as (
      select a.id, a.supersedes_id from app.authorizations a where a.id = ${id}
      union all
      select p.id, p.supersedes_id from chain c join app.authorizations p on p.id = c.supersedes_id
    )
    select v.id, ${local(sql`v.scheduled_start`)} as start, ${local(sql`v.check_out_at`)} as check_out, v.units, ${minutesApart(sql`v.scheduled_start`, sql`v.scheduled_end`)} as minutes, v.status,
      (v.status = 'scheduled' and v.scheduled_start < now() - ${LATE_AFTER}) as late
    from app.visits v join chain c on c.id = v.authorization_id
    where v.status not in ('cancelled', 'missed')
    order by v.scheduled_start desc`);

/** Approved visits are already in the units used. */
const counted = (v: VisitRow) => (VISIT_PAYABLE_STATUSES as readonly VisitStatus[]).includes(v.status);
const unitsOf = (v: VisitRow, unit: ServiceUnit) => (v.units === null ? unitsFor(v.minutes ?? 0, unit) : Number(v.units));

async function detailOf(tx: Tx, asked: string, seesVisits: boolean): Promise<AuthorizationDetail | null> {
  const [head] = await tx.execute<{ id: string }>(sql`
    with recursive newer as (
      select a.id, 0 as n from app.authorizations a where a.id = ${asked}
      union all
      select a.id, o.n + 1 from newer o join app.authorizations a on a.supersedes_id = o.id
    )
    select id from newer order by n desc limit 1`);
  if (!head) return null;
  const [row] = await rowsOf(tx, eq(authorizations.id, head.id));
  if (!row) return null;
  const [client] = await tx.select({ status: clients.status }).from(clients).where(eq(clients.id, row.client.id));
  const authorization = (await authorizationsOfClient(tx, row.client.id)).find((a) => a.id === row.id)!;
  const visits = await visitsOf(tx, row.id);
  const today = await agencyToday(tx);
  // D-177: units for each month count this month's visits only.
  const booked = visits.filter((v) => !counted(v) && (row.unitsPeriod === "total" || v.start.slice(0, 7) === today.slice(0, 7)));
  return {
    today,
    row,
    authorization,
    discharged: client!.status === "discharged",
    unitsBooked: booked.reduce((sum, v) => sum + unitsOf(v, row.service.unit), 0),
    visits: seesVisits
      ? {
          total: visits.length,
          newest: visits.slice(0, NEWEST).map((v) => ({ id: v.id, start: split(v.start)!, units: unitsOf(v, row.service.unit), status: v.status, late: v.late, checkOut: split(v.check_out) })),
        }
      : null,
  };
}

export function authorizationRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // The page holds the list whole, so words typed to find a person never leave it.
  r.get("/authorizations", async (c) => {
    if (!listsAuthorizations(c.var.roles)) return fail(c, 403, "FORBIDDEN", REFUSED);
    const body = await inTenant(c, async (tx): Promise<AuthorizationList> => {
      const items = await rowsOf(tx);
      await tx.insert(auditEvents).values(audit(c, "view", "authorization", null, null, { list: "all", count: items.length }));
      return { today: await agencyToday(tx), items };
    });
    return c.json(body);
  });

  // ?view=<AUTHORIZATION_VIEWS>  ?center=<id>  ?kind=<CLIENT_SERVICES>  ?bcba=<staff id>: the filters on screen, as a CSV.
  r.get("/authorizations/export", async (c) => {
    if (!listsAuthorizations(c.var.roles)) return fail(c, 403, "FORBIDDEN", REFUSED);
    const asked: AuthorizationListQuery = Object.fromEntries(AUTHORIZATION_LIST_QUERY.map((k) => [k, c.req.query(k)]));
    const csv = await inTenant(c, async (tx) => {
      const items = pickAuthorizations(await rowsOf(tx), asked);
      await tx.insert(auditEvents).values(audit(c, "export", "authorization", null, null, { count: items.length, format: "csv" }));
      return authorizationsCsv(items, await agencyToday(tx));
    });
    return new Response(csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="authorizations.csv"', "Cache-Control": "private, no-store" },
    });
  });

  r.get("/authorizations/:id", async (c) => {
    if (!listsAuthorizations(c.var.roles)) return fail(c, 403, "FORBIDDEN", REFUSED);
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const detail = await inTenant(c, async (tx) => {
      const d = await detailOf(tx, id, roleCan(c.var.roles, "schedule", "read"));
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "authorization", d.row.id, d.row.client.id));
      return d;
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });
  return r;
}
