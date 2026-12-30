// PLAT-07 (D-114): Regional Centers for the office: each with what it still
// needs, whose authorizations end soon, who is assigned and where last month
// stands, and one center with all of it. Reading only: the settings themselves
// change in settings.ts. A reader who does not assign people or see the
// schedule gets null for those parts.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { auditEvents, authorizations, clients, invoices, placeAssignments, regionalCenters, staff, vendorServices, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { BILLING_ENTER_MONTHS, CENTER_INVOICE_MONTHS, roleCan, type CenterAuthorizations, type CenterInvoices, type CenterPage, type CenterWork, type CenterWorkList, type ClientService, type CenterEnding, type ServiceGap } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { agencyToday, centerMonths } from "./billing.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { centerOut, clientsWithOpenAuthorizations, loadDetail } from "./settings.ts";
import { unitsLeftIn, unitsPeriodOf, unitsUsedIn } from "./units.ts";

const NOT_FOUND = "No Regional Center with that ID";
/** AUTH-04: an authorization is "ending" this many days ahead. */
const ENDING_DAYS = 30;
/** Months on a center's page. */
const PAGE_MONTHS = 3;

/** The service day of a visit, on the agency's calendar, as the worksheet reads it. */
const served = sql`coalesce(${visits.checkInAt}, ${visits.scheduledStart})::date`;

type CenterRow = typeof regionalCenters.$inferSelect;

/** Approved visits no rate covers, by service: the worksheet holds them (BILL-03). Over the months the Billing home still asks for. */
async function visitsWithNoRate(tx: Tx, centerIds: string[]) {
  return tx
    .select({ serviceId: vendorServices.id, visits: sql<number>`count(*)::int`, since: sql<string>`min(${served})::text` })
    .from(visits)
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(
      and(
        inArray(vendorServices.regionalCenterId, centerIds),
        eq(visits.status, "approved"),
        isNull(visits.invoiceLineId),
        sql`${visits.units} > 0`,
        sql`${served} >= (date_trunc('month', current_date) - make_interval(months => ${BILLING_ENTER_MONTHS}))::date`,
        sql`${served} between ${authorizations.startDate} and ${authorizations.endDate}`,
        sql`not exists (select 1 from app.vendor_service_rates r where r.vendor_service_id = ${vendorServices.id} and r.effective_from <= ${served})`,
      ),
    )
    .groupBy(vendorServices.id);
}

/** What each center's services still need, by center. */
async function gapsFor(tx: Tx, centerIds: string[]): Promise<Map<string, ServiceGap[]>> {
  const out = new Map<string, ServiceGap[]>(centerIds.map((id) => [id, []]));
  if (!centerIds.length) return out;
  const services = await tx
    .select({
      id: vendorServices.id,
      name: vendorServices.name,
      // Only a center's own services are read here.
      centerId: sql<string>`${vendorServices.regionalCenterId}`,
      kind: vendorServices.kind,
      active: vendorServices.active,
      // vendor_services.id by hand: inside the subquery the column alone would be the rate's.
      rated: sql<boolean>`exists (select 1 from app.vendor_service_rates r where r.vendor_service_id = vendor_services.id)`,
    })
    .from(vendorServices)
    .where(inArray(vendorServices.regionalCenterId, centerIds))
    .orderBy(asc(vendorServices.name));
  const waiting = new Map((await visitsWithNoRate(tx, centerIds)).map((w) => [w.serviceId, w]));
  for (const s of services) {
    const w = waiting.get(s.id);
    const gap = { service: { id: s.id, name: s.name }, rated: s.rated, visits: w?.visits ?? 0, since: w?.since ?? null };
    const list = out.get(s.centerId)!;
    if (w || (s.active && !s.rated)) list.push({ ...gap, needs: "rate" });
    if (s.active && s.kind === null) list.push({ ...gap, needs: "kind", visits: 0, since: null });
  }
  return out;
}

/** Active individuals' authorizations that end soon with nothing after them, soonest first. */
async function endingFor(tx: Tx, centerIds: string[], of: SQL = inArray(clients.regionalCenterId, centerIds)): Promise<(CenterEnding & { centerId: string })[]> {
  if (!centerIds.length) return [];
  return tx
    .select({
      id: authorizations.id,
      centerId: clients.regionalCenterId,
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
      service: { name: vendorServices.name, unit: vendorServices.unit },
      endDate: authorizations.endDate,
      unitsLeft: sql<number>`greatest(0, ${unitsLeftIn(authorizations.id)})::float8`,
      unitsPeriod: unitsPeriodOf(authorizations.vendorServiceId),
      asked: sql<boolean>`${authorizations.status} = 'renewal_requested'`,
      coordinator: clients.coordinatorName,
    })
    .from(authorizations)
    .innerJoin(clients, eq(clients.id, authorizations.clientId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(
      and(
        of,
        eq(clients.status, "active"),
        sql`${authorizations.status} <> 'ended'`,
        sql`${authorizations.endDate} between current_date and current_date + ${ENDING_DAYS}::int`,
        sql`not exists (select 1 from app.authorizations n where n.client_id = ${authorizations.clientId} and n.vendor_service_id = ${authorizations.vendorServiceId}
          and n.status <> 'ended' and n.start_date > ${authorizations.startDate})`,
      ),
    )
    .orderBy(asc(authorizations.endDate), asc(clients.lastName), asc(clients.firstName));
}

async function listCenters(tx: Tx, assigns: boolean): Promise<CenterWorkList> {
  const rows = await tx
    .select({
      center: regionalCenters,
      serviceCount: sql<number>`(select count(*)::int from app.vendor_services s where s.regional_center_id = regional_centers.id and s.active)`,
      activeClients: sql<number>`(select count(*)::int from app.clients k where k.regional_center_id = regional_centers.id and k.status = 'active')`,
      serviceKinds: sql<ClientService[]>`(select coalesce(array_agg(distinct s.kind order by s.kind) filter (where s.kind is not null), '{}')
        from app.vendor_services s where s.regional_center_id = regional_centers.id and s.active)`,
    })
    .from(regionalCenters)
    .orderBy(desc(regionalCenters.active), asc(regionalCenters.name));
  const used = rows.map((r) => r.center).filter((c) => c.active);
  const ids = used.map((c) => c.id);
  const gaps = await gapsFor(tx, ids);
  const ending = await endingFor(tx, ids);
  const assigned =
    assigns && ids.length
      ? await tx
          .select({ centerId: placeAssignments.regionalCenterId, name: staff.name })
          .from(placeAssignments)
          .innerJoin(staff, eq(staff.id, placeAssignments.staffId))
          .where(and(inArray(placeAssignments.regionalCenterId, ids), isNull(placeAssignments.endedOn), eq(staff.active, true)))
          .orderBy(asc(staff.name))
      : [];
  const [last] = await centerMonths(tx, used, 1, 1);
  return {
    lastMonth: last!.month,
    items: rows.map(
      ({ center, ...counts }): CenterWork => ({
        ...centerOut(center),
        ...counts,
        ending: ending.filter((e) => e.centerId === center.id).length,
        assigned: assigns ? assigned.filter((a) => a.centerId === center.id).map((a) => a.name) : null,
        gaps: gaps.get(center.id) ?? [],
        last: last!.centers.find((m) => m.center.id === center.id) ?? null,
      }),
    ),
  };
}

/** Service Coordinators named on active individuals. The name joins them; the first email and phone on file go with it. */
async function coordinatorsOf(tx: Tx, id: string): Promise<CenterPage["coordinators"]> {
  const rows = await tx
    .select({
      name: clients.coordinatorName,
      email: sql<string | null>`min(${clients.coordinatorEmail})`,
      phone: sql<string | null>`min(${clients.coordinatorPhone})`,
      clients: sql<number>`count(*)::int`,
    })
    .from(clients)
    .where(and(eq(clients.regionalCenterId, id), eq(clients.status, "active"), sql`${clients.coordinatorName} is not null`))
    .groupBy(clients.coordinatorName)
    .orderBy(clients.coordinatorName);
  return rows.map((x) => ({ ...x, name: x.name! }));
}

/** Active individuals with a visit in the last 30 days. */
async function seenAt(tx: Tx, id: string): Promise<number> {
  const [r] = await tx
    .select({ n: sql<number>`count(distinct ${visits.clientId})::int` })
    .from(visits)
    .innerJoin(clients, eq(clients.id, visits.clientId))
    .where(and(eq(clients.regionalCenterId, id), eq(clients.status, "active"), sql`${visits.status} <> 'cancelled'`, sql`${visits.checkInAt} > now() - interval '30 days'`));
  return r!.n;
}

/**
 * AUTH-04, D-161: every authorization of the center's individuals, what ends first on top.
 * D-179: `of` picks another set, such as those on one community partner's services.
 */
export async function authorizationsOf(tx: Tx, id: string, of: SQL = eq(clients.regionalCenterId, id)): Promise<CenterAuthorizations> {
  const today = await agencyToday(tx);
  const ending = new Set((await endingFor(tx, [id], of)).map((e) => e.id));
  const rows = await tx
    .select({
      id: authorizations.id,
      number: authorizations.number,
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci },
      service: { name: vendorServices.name, unit: vendorServices.unit },
      startDate: authorizations.startDate,
      endDate: authorizations.endDate,
      unitsAuthorized: authorizations.unitsAuthorized,
      unitsApproved: authorizations.unitsApproved,
      unitsUsed: unitsUsedIn(authorizations.id),
      unitsPeriod: unitsPeriodOf(authorizations.vendorServiceId),
      status: authorizations.status,
    })
    .from(authorizations)
    .innerJoin(clients, eq(clients.id, authorizations.clientId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(of)
    .orderBy(asc(authorizations.endDate), asc(clients.lastName), asc(clients.firstName));
  return { today, items: rows.map((r) => ({ ...r, open: r.status !== "ended" && r.endDate >= today, ending: ending.has(r.id) })) };
}

/** How many months its Invoices tab has: from its first visit or invoice to this month, and never fewer than the overview shows. */
async function invoiceMonths(tx: Tx, id: string): Promise<number> {
  const [r] = await tx.execute<{ n: number | null }>(sql`
    select ((extract(year from age(date_trunc('month', current_date), f.first)) * 12 + extract(month from age(date_trunc('month', current_date), f.first))) + 1)::int as n
    from (select date_trunc('month', least(
      (select min(${invoices.month}) from ${invoices} where ${invoices.regionalCenterId} = ${id}),
      (select min(${served}) from ${visits} join ${authorizations} on ${authorizations.id} = ${visits.authorizationId}
        join ${vendorServices} on ${vendorServices.id} = ${authorizations.vendorServiceId}
        where ${vendorServices.regionalCenterId} = ${id} and ${visits.checkInAt} is not null)
    )) as first) f`);
  return Math.min(CENTER_INVOICE_MONTHS, Math.max(PAGE_MONTHS, r?.n ?? 0));
}

const monthsOf = async (tx: Tx, center: CenterRow, count: number) => (await centerMonths(tx, [center], count)).map((m) => ({ ...m.centers[0]!, month: m.month }));

async function pageOf(tx: Tx, center: CenterRow, seesVisits: boolean): Promise<CenterPage> {
  const ending = await endingFor(tx, [center.id]);
  return {
    ...(await loadDetail(tx, center.id))!,
    today: await agencyToday(tx),
    gaps: center.active ? (await gapsFor(tx, [center.id])).get(center.id)! : [],
    ending: ending.map((e) => ({ id: e.id, client: e.client, service: e.service, endDate: e.endDate, unitsLeft: e.unitsLeft, unitsPeriod: e.unitsPeriod, asked: e.asked, coordinator: e.coordinator })),
    seen: seesVisits ? await seenAt(tx, center.id) : null,
    clientsWithOpenAuthorizations: await clientsWithOpenAuthorizations(tx, center.id),
    coordinators: await coordinatorsOf(tx, center.id),
    months: await monthsOf(tx, center, PAGE_MONTHS),
    counts: {
      authorizations: await tx.$count(authorizations, inArray(authorizations.clientId, tx.select({ id: clients.id }).from(clients).where(eq(clients.regionalCenterId, center.id)))),
      invoices: await invoiceMonths(tx, center.id),
    },
  };
}

export function centerRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/centers", async (c) => c.json(await inTenant(c, (tx) => listCenters(tx, roleCan(c.var.roles, "place_assignments", "write")))));

  r.get("/centers/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx) => {
      const [center] = await tx.select().from(regionalCenters).where(eq(regionalCenters.id, id));
      if (!center) return null;
      const page = await pageOf(tx, center, roleCan(c.var.roles, "schedule", "read"));
      // The page names individuals whose authorizations end soon, so reading it is on record (PLAT-02).
      await tx.insert(auditEvents).values(audit(c, "view", "regional_center", id, null, { count: page.ending.length }));
      return page;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  /** One of the lists behind a center's tabs. Each names individuals or their money, so reading it is on record. */
  const listOf = <T>(list: string, read: (tx: Tx, center: CenterRow) => Promise<{ body: T; count: number }>) => async (c: Context<Env>) => {
    const id = c.req.param("id") ?? "";
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx) => {
      const [center] = await tx.select().from(regionalCenters).where(eq(regionalCenters.id, id));
      if (!center) return null;
      const got = await read(tx, center);
      await tx.insert(auditEvents).values(audit(c, "view", "regional_center", id, null, { list, count: got.count }));
      return got.body;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  };

  r.get("/centers/:id/authorizations", listOf("authorizations", async (tx, center) => {
    const body = await authorizationsOf(tx, center.id);
    return { body, count: body.items.length };
  }));

  r.get("/centers/:id/invoices", listOf("invoices", async (tx, center) => {
    const body: CenterInvoices = { today: await agencyToday(tx), months: await monthsOf(tx, center, await invoiceMonths(tx, center.id)) };
    return { body, count: body.months.length };
  }));

  return r;
}
