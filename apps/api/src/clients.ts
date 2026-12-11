// Clients and their authorizations (CLIENT-01, CLIENT-05, AUTH-01, AUTH-06, AUTH-07).
// Client data is PHI: every read and change writes an audit event (PLAT-03).
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, ilike, inArray, isNull, max, ne, or, sql, type SQL } from "drizzle-orm";
import {
  auditEvents,
  authorizations,
  cards,
  clients,
  facilities,
  plans,
  regionalCenters,
  renewalRequests,
  staff,
  vendorServices,
  visits,
  withTenant,
  type Db,
  type Tx,
} from "@tendline/db";
import {
  CLIENT_LIST_QUERY,
  CLIENT_STATUSES,
  CLIENT_VISIT_RANGES,
  type ClientOverview,
  type ClientPlans,
  type ClientVisits,
  type Authorization,
  type ClientCounts,
  type ClientDetail,
  type ClientList,
  type ClientSearch,
  type ClientStatus,
  type ClientSummary,
  type RenewalDraft,
  type RenewalRequest,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { acknowledges, Invalid, parseAuthorization, parseAuthorizationTerms, parseClient, parseRenewalRequest } from "./parse.ts";
import { guardAssignment } from "./staff.ts";
import { noGeocoder, type GeocodingAdapter } from "@tendline/adapter-geocoding";
import { clientPlans, currentPlans } from "./plans.ts";
import { endCard, issueCard, type CardPlaceOf } from "./cards.ts";
import { rowsQuery, summaryOut as visitOut } from "./visits.ts";
import { dayOf, local, split, viewerTodayStart } from "./time.ts";

type ClientRow = typeof clients.$inferSelect;
type CenterRow = Pick<typeof regionalCenters.$inferSelect, "id" | "name" | "shortName">;
type AuthRow = typeof authorizations.$inferSelect & { service: typeof vendorServices.$inferSelect; renewalRequestedOn: string | null; renewalRequest: RenewalRequest | null };

const authOut = (a: AuthRow): Authorization => ({
  id: a.id,
  number: a.number,
  service: {
    id: a.service.id,
    name: a.service.name,
    vendorNumber: a.service.vendorNumber,
    serviceCode: a.service.serviceCode,
    subCode: a.service.subCode,
    unit: a.service.unit,
  },
  startDate: a.startDate,
  endDate: a.endDate,
  unitsAuthorized: a.unitsAuthorized,
  unitsUsed: a.unitsUsed,
  status: a.status,
  renewalRequestedOn: a.renewalRequestedOn,
  renewalRequest: a.renewalRequest,
  version: a.version,
  supersedesId: a.supersedesId,
});

function summaryOut(row: ClientRow, center: CenterRow, bcba: { id: string; name: string } | null, auths: AuthRow[], crisisOnly: boolean): ClientSummary {
  const open = auths.filter((a) => a.status !== "ended").sort((x, y) => x.endDate.localeCompare(y.endDate));
  const next = open[0];
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    preferredName: row.preferredName,
    uci: row.uci,
    status: row.status,
    services: row.services,
    city: row.city,
    regionalCenter: { id: center.id, name: center.name, shortName: center.shortName },
    bcba,
    nextAuthorization: next
      ? {
          id: next.id,
          endDate: next.endDate,
          unitsAuthorized: next.unitsAuthorized,
          unitsUsed: next.unitsUsed,
          status: next.status,
          serviceName: next.service.name,
          unit: next.service.unit,
        }
      : null,
    nextVisit: null,
    crisisOnly,
  };
}

/** Each client's first booked visit from today on that has not been checked into. */
async function nextVisits(tx: Tx, clientIds: string[]): Promise<Map<string, ClientSummary["nextVisit"]>> {
  if (!clientIds.length) return new Map();
  const rows = await tx
    .selectDistinctOn([visits.clientId], { clientId: visits.clientId, id: visits.id, start: local(visits.scheduledStart) })
    .from(visits)
    .where(and(inArray(visits.clientId, clientIds), eq(visits.status, "scheduled"), sql`${visits.scheduledStart} >= ${viewerTodayStart}`))
    .orderBy(visits.clientId, asc(visits.scheduledStart));
  return new Map(rows.map((r) => [r.clientId, { id: r.id, start: split(r.start)! }]));
}

async function authsFor(tx: Tx, clientIds: string[]): Promise<AuthRow[]> {
  if (!clientIds.length) return [];
  const rows = await tx
    .select({ a: authorizations, service: vendorServices, renewalRequestedOn: dayOf(authorizations.renewalRequestedAt) })
    .from(authorizations)
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(inArray(authorizations.clientId, clientIds));
  const newest = await renewalRequestsFor(tx, rows.map((r) => r.a.id));
  return rows.map((r) => ({ ...r.a, service: r.service, renewalRequestedOn: r.renewalRequestedOn, renewalRequest: newest.get(r.a.id) ?? null }));
}

/** AUTH-06: the newest written renewal request of each authorization. */
async function renewalRequestsFor(tx: Tx, authIds: string[]): Promise<Map<string, RenewalRequest>> {
  if (!authIds.length) return new Map();
  const rows = await tx
    .selectDistinctOn([renewalRequests.authorizationId], { r: renewalRequests, by: { id: staff.id, name: staff.name } })
    .from(renewalRequests)
    .leftJoin(staff, eq(staff.id, renewalRequests.requestedBy))
    .where(inArray(renewalRequests.authorizationId, authIds))
    .orderBy(renewalRequests.authorizationId, desc(renewalRequests.requestedAt));
  return new Map(
    rows.map(({ r, by }) => [
      r.authorizationId,
      { id: r.id, units: r.units, startDate: r.startDate, endDate: r.endDate, reason: r.reason, requestedAt: r.requestedAt.toISOString(), requestedBy: by?.id ? { id: by.id, name: by.name } : null },
    ]),
  );
}

const plusDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/**
 * AUTH-06, D-54: the words of a renewal request, for staff to send the way the
 * Regional Center takes client details. Tendline does not email it.
 */
function renewalText(x: {
  client: { firstName: string; lastName: string; uci: string | null };
  auth: { number: string; startDate: string; endDate: string; unitsAuthorized: number; unitsUsed: number };
  service: { name: string; serviceCode: string; subCode: string | null };
  ask: { units: number; startDate: string; endDate: string; reason: string | null };
  coordinator: string | null;
}): string {
  const code = x.service.subCode ? `${x.service.serviceCode}-${x.service.subCode}` : x.service.serviceCode;
  return [
    `${x.coordinator ? `Dear ${x.coordinator},` : "Hello,"}`,
    "",
    `We ask to renew authorization ${x.auth.number} for ${x.client.firstName} ${x.client.lastName}${x.client.uci ? ` (UCI ${x.client.uci})` : ""}.`,
    "",
    `Service: ${x.service.name}, code ${code}`,
    `Now: ${x.auth.startDate} to ${x.auth.endDate}, ${x.auth.unitsAuthorized} units, ${x.auth.unitsUsed} used`,
    `Asked for: ${x.ask.startDate} to ${x.ask.endDate}, ${x.ask.units} units`,
    "",
    `Why: ${x.ask.reason ?? "[Why the client still needs this service]"}`,
  ].join("\n");
}

function clientQuery(tx: Tx, where: SQL | undefined) {
  return tx
    .select({
      client: clients,
      center: { id: regionalCenters.id, name: regionalCenters.name, shortName: regionalCenters.shortName },
      bcbaName: staff.name,
      // 0031: a limited reader sees some clients only while on the crisis line.
      crisisOnly: sql<boolean>`not app.client_is_own(${clients.id})`,
    })
    .from(clients)
    .innerJoin(regionalCenters, eq(regionalCenters.id, clients.regionalCenterId))
    .leftJoin(staff, eq(staff.id, clients.bcbaId))
    .where(where)
    .orderBy(asc(clients.lastName), asc(clients.firstName));
}

async function loadDetail(tx: Tx, id: string): Promise<ClientDetail | null> {
  const [row] = await clientQuery(tx, eq(clients.id, id));
  if (!row) return null;
  const auths = await authsFor(tx, [id]);
  const next = await nextVisits(tx, [id]);
  const c = row.client;
  const order = (a: AuthRow) => (a.status === "ended" ? 1 : 0);
  const sorted = [...auths].sort((x, y) => order(x) - order(y) || (order(x) ? y.endDate.localeCompare(x.endDate) : x.endDate.localeCompare(y.endDate)));
  return {
    ...summaryOut(c, row.center, c.bcbaId && row.bcbaName ? { id: c.bcbaId, name: row.bcbaName } : null, auths, row.crisisOnly),
    nextVisit: next.get(id) ?? null,
    dob: c.dob,
    language: c.language,
    addressLine: c.addressLine,
    zip: c.zip,
    coordinatorName: c.coordinatorName,
    coordinatorEmail: c.coordinatorEmail,
    coordinatorPhone: c.coordinatorPhone,
    facility: c.facilityId ? ((await tx.select({ id: facilities.id, name: facilities.name }).from(facilities).where(eq(facilities.id, c.facilityId)))[0] ?? null) : null,
    mapped: c.addressLat !== null,
    dischargedAt: c.dischargedAt,
    authorizations: sorted.map(authOut),
    counts: await countsOf(tx, id),
    crisisPlanId:
      (
        await tx
          .select({ id: plans.id })
          .from(plans)
          .where(and(eq(plans.clientId, id), eq(plans.type, "crisis"), eq(plans.status, "final")))
          .orderBy(desc(plans.finalAt))
          .limit(1)
      )[0]?.id ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

/** A visit counts once it was due: booked visits still to come are left out of the record's history. */
const due = sql`${visits.scheduledStart} <= now()`;
const VISIT_PAGE = 25;
/** Units a week are worked out over this many weeks. */
const PACE_WEEKS = 4;

/** The numbers on the record's tabs. */
async function countsOf(tx: Tx, id: string): Promise<ClientDetail["counts"]> {
  const [row] = await tx.execute<ClientDetail["counts"]>(sql`
    select
      (select count(*)::int from app.visits where client_id = ${id} and status <> 'cancelled' and scheduled_start <= now()) as "visits",
      (select count(*)::int from app.plans where client_id = ${id}) as "plans",
      (select count(*)::int from app.crisis_calls where client_id = ${id}) as "crisisCalls",
      (select count(*)::int from app.documents where client_id = ${id} and archived_at is null) as "documents"`);
  return row!;
}

async function overview(tx: Tx, id: string, open: { id: string }[]): Promise<ClientOverview> {
  const plans = await clientPlans(tx, id);
  const [card] = await tx
    .select({ id: cards.id, shortCode: cards.shortCode, since: sql<string>`${dayOf(cards.issuedAt)}` })
    .from(cards)
    .where(and(eq(cards.clientId, id), eq(cards.kind, "qr_card"), isNull(cards.deactivatedAt)));
  const [scan] = card
    ? await tx.select({ at: local(max(visits.checkInAt)) }).from(visits).where(eq(visits.checkInCardId, card.id))
    : [];
  const recent = await rowsQuery(tx, and(eq(visits.clientId, id), ne(visits.status, "cancelled"), due));
  const first = open[0];
  const [used] = first
    ? await tx
        .select({ units: sql<string>`coalesce(sum(${visits.units}), 0)` })
        .from(visits)
        .where(and(eq(visits.authorizationId, first.id), sql`${visits.checkInAt} > now() - make_interval(weeks => ${PACE_WEEKS})`))
    : [];
  return {
    card: card ? { shortCode: card.shortCode, since: card.since, lastScan: split(scan?.at ?? null) } : null,
    recentVisits: recent.reverse().slice(0, 4).map(visitOut),
    plans: currentPlans(plans),
    pace: first ? { authorizationId: first.id, unitsPerWeek: Math.round((Number(used!.units) / PACE_WEEKS) * 10) / 10 } : null,
  };
}

const PAGE_SIZE = 50;
const NOT_FOUND = "No client with that ID";

/** VISIT-10: a facility named for a client must be one of the agency's active facilities. */
async function activeFacility(tx: Tx, id: string | null | undefined) {
  if (!id) return;
  const [f] = await tx.select({ active: facilities.active }).from(facilities).where(eq(facilities.id, id));
  if (!f?.active) throw new Invalid("Choose one of the agency's active facilities");
}

export function clientRoutes(db: Db, geocoding: GeocodingAdapter = noGeocoder(), cardPlace?: CardPlaceOf) {
  const r = new Hono<Env>();
  /**
   * VISIT-03: the home address as a map point, found again whenever the address changes.
   * An address with no street, or one the geocoder can't find, has no point.
   */
  const pointOf = async (a: { addressLine: string | null; city: string | null; zip: string | null }) => {
    const p = a.addressLine && (a.city || a.zip) ? await geocoding.locate({ line: a.addressLine, city: a.city ?? "", zip: a.zip ?? "" }) : null;
    return { addressLat: p?.lat ?? null, addressLng: p?.lng ?? null };
  };
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // Filters on the next authorization are worked out here, not in SQL, so the
  // whole status list is read; an agency has hundreds of clients, not millions.
  async function list(c: Context<Env>, f: ClientSearch): Promise<ClientList> {
    const status = (CLIENT_STATUSES as readonly string[]).includes(f.status ?? "") ? (f.status as ClientStatus) : "active";
    // The words typed, with LIKE's own wildcards taken literally.
    const q = typeof f.q === "string" ? f.q.trim().slice(0, 100).replace(/[\\%_]/g, "\\$&") : "";
    const rc = f.rc;
    // CLIENT-01: "me" is the reader's own caseload as BCBA.
    const bcba = f.bcba === "me" ? c.var.userId : f.bcba && UUID.test(f.bcba) ? f.bcba : null;
    const attention = (["ending", "unauthorized"] as const).find((a) => a === f.attention) ?? null;
    const sort = f.sort === "ending" ? "ending" : "name";
    const page = Math.max(1, Math.min(10_000, Number.parseInt(f.page ?? "1", 10) || 1));
    const shared = and(
      q
        ? or(
            ilike(clients.firstName, `%${q}%`),
            ilike(clients.lastName, `%${q}%`),
            ilike(sql`${clients.firstName} || ' ' || ${clients.lastName}`, `%${q}%`),
            eq(clients.uci, q),
          )
        : undefined,
      rc && UUID.test(rc) ? eq(clients.regionalCenterId, rc) : undefined,
      f.bcba ? (bcba ? eq(clients.bcbaId, bcba) : sql`false`) : undefined,
    );
    return inTenant(c, async (tx): Promise<ClientList> => {
      const rows = await clientQuery(tx, and(shared, eq(clients.status, status)));
      const auths = await authsFor(tx, rows.map((x) => x.client.id));
      const grouped = await tx
        .select({ status: clients.status, n: sql<number>`count(*)::int` })
        .from(clients)
        .where(shared)
        .groupBy(clients.status);
      // The agency's day (D-26): authorization dates end on the agency's calendar.
      const [day] = await tx.execute<{ today: string; soon: string }>(sql`select current_date::text as today, (current_date + 30)::text as soon`);
      const { today, soon } = day!;

      const all = rows.map((x) =>
        summaryOut(
          x.client,
          x.center,
          x.client.bcbaId && x.bcbaName ? { id: x.client.bcbaId, name: x.bcbaName } : null,
          auths.filter((a) => a.clientId === x.client.id),
          x.crisisOnly,
        ),
      );
      const isEnding = (i: ClientSummary) => i.nextAuthorization !== null && i.nextAuthorization.endDate <= soon;
      // Authorizations of crisis-only clients are hidden from the reader, so they are never counted as missing.
      const isUnauthorized = (i: ClientSummary) => i.nextAuthorization === null && !i.crisisOnly;
      let items = attention === "ending" ? all.filter(isEnding) : attention === "unauthorized" ? all.filter(isUnauthorized) : all;
      if (sort === "ending") {
        // Soonest end first; clients with no open authorization last.
        items = [...items].sort((a, b) => (a.nextAuthorization?.endDate ?? "9999").localeCompare(b.nextAuthorization?.endDate ?? "9999"));
      }
      const paged = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      const upcoming = await nextVisits(tx, paged.map((i) => i.id));
      const pageItems = paged.map((i) => ({ ...i, nextVisit: upcoming.get(i.id) ?? null }));
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: status, count: pageItems.length }));

      const counts: ClientCounts = { active: 0, on_hold: 0, discharged: 0 };
      for (const g of grouped) counts[g.status] = g.n;
      return {
        items: pageItems,
        counts,
        attention: { ending: all.filter(isEnding).length, unauthorized: all.filter(isUnauthorized).length },
        total: items.length,
        page,
        pageSize: PAGE_SIZE,
        today,
      };
    });
  }

  // ?status=active|on_hold|discharged  ?rc=<Regional Center id>  ?attention=ending|unauthorized  ?sort=name|ending  ?page=1
  // No search words here: they go to POST /clients/search, so no URL or access log holds a client's name.
  r.get("/clients", async (c) => {
    if (c.req.query("q") !== undefined) return fail(c, 400, "VALIDATION", "Send search words to POST /clients/search, not in the URL");
    return c.json(await list(c, Object.fromEntries(CLIENT_LIST_QUERY.map((k) => [k, c.req.query(k)]))));
  });

  // The same list, filtered by words typed: a name or a UCI.
  r.post("/clients/search", async (c) => {
    const raw: unknown = await c.req.json().catch(() => null);
    if (typeof raw !== "object" || raw === null) return fail(c, 400, "VALIDATION", "Send a JSON object");
    const b = raw as Record<string, unknown>;
    const pick = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : undefined);
    const q = pick("q");
    return c.json(await list(c, { ...Object.fromEntries(CLIENT_LIST_QUERY.map((k) => [k, pick(k)])), ...(q ? { q } : {}) }));
  });

  r.get("/clients/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const detail = await inTenant(c, async (tx) => {
      const d = await loadDetail(tx, id);
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "client", id, id));
      return d;
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-01: the record's first tab: tab counts, the card, recent visits, current plans and how fast units are used.
  r.get("/clients/:id/overview", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx) => {
      const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, id));
      if (!client) return null;
      const open = await tx
        .select({ id: authorizations.id })
        .from(authorizations)
        .where(and(eq(authorizations.clientId, id), ne(authorizations.status, "ended")))
        .orderBy(asc(authorizations.endDate));
      const o = await overview(tx, id, open);
      await tx.insert(auditEvents).values(audit(c, "view", "client", id, id, { tab: "overview" }));
      return o;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // ?range=authorization|90d|all  ?page=. The client's visits, newest first, with what they add up to.
  r.get("/clients/:id/visits", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const asked = CLIENT_VISIT_RANGES.find((x) => x === c.req.query("range"));
    const page = Math.max(1, Number.parseInt(c.req.query("page") ?? "1", 10) || 1);
    const body = await inTenant(c, async (tx): Promise<ClientVisits | null> => {
      const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, id));
      if (!client) return null;
      const [auth] = await tx
        .select({ a: authorizations, unit: vendorServices.unit })
        .from(authorizations)
        .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        .where(and(eq(authorizations.clientId, id), ne(authorizations.status, "ended")))
        .orderBy(asc(authorizations.endDate))
        .limit(1);
      // With no open authorization, the default is the last 90 days.
      const range = asked ?? (auth ? "authorization" : "90d");
      const [day] = await tx.execute<{ d: string }>(sql`select (current_date - 90)::text as d`);
      const since = range === "authorization" && auth ? auth.a.startDate : range === "all" ? null : day!.d;
      const rows = await rowsQuery(
        tx,
        and(eq(visits.clientId, id), due, since ? sql`${visits.scheduledStart} >= ${since}::date` : undefined),
      );
      const all = rows.reverse().map(visitOut);
      const held = all.filter((v) => v.status !== "cancelled");
      const checked = held.filter((v) => v.checkOut !== null);
      const pages = Math.max(1, Math.ceil(all.length / VISIT_PAGE));
      const p = Math.min(page, pages);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, id, { list: "client", range, count: all.length }));
      return {
        range,
        since,
        authorization: auth
          ? { id: auth.a.id, number: auth.a.number, unitsAuthorized: auth.a.unitsAuthorized, unitsUsed: auth.a.unitsUsed, unit: auth.unit }
          : null,
        summary: {
          visits: held.length,
          units: Math.round(held.reduce((n, v) => n + (v.units ?? 0), 0) * 100) / 100,
          verifiedFirstPass: checked.length ? Math.round((checked.filter((v) => v.verification === "verified").length / checked.length) * 100) : null,
          cancelled: all.length - held.length,
        },
        items: all.slice((p - 1) * VISIT_PAGE, p * VISIT_PAGE),
        total: all.length,
        page: p,
        pages,
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // CLIENT-02: every version of the client's plans.
  r.get("/clients/:id/plans", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<ClientPlans | null> => {
      const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, id));
      if (!client) return null;
      const items = await clientPlans(tx, id);
      await tx.insert(auditEvents).values(audit(c, "view", "plan", null, id, { list: "client", count: items.length }));
      return { items };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  r.post("/clients", async (c) => {
    const raw = await c.req.json().catch(() => null);
    const input = parseClient(raw, true);
    const point = await pointOf({ addressLine: input.addressLine ?? null, city: input.city ?? null, zip: input.zip ?? null });
    const prefix = cardPlace ? (await cardPlace(c)).prefix : null;
    const created = await inTenant(c, async (tx) => {
      if (input.bcbaId) await guardAssignment(tx, input.bcbaId, acknowledges(raw));
      await activeFacility(tx, input.facilityId);
      const [row] = await tx
        .insert(clients)
        .values({ ...input, ...point, firstName: input.firstName!, lastName: input.lastName!, dob: input.dob!, regionalCenterId: input.regionalCenterId!, createdBy: c.var.userId })
        .returning({ id: clients.id });
      await tx.insert(auditEvents).values(audit(c, "create", "client", row!.id, row!.id));
      // CLIENT-04: every client starts with a card, so the first visit can be scanned.
      if (prefix && input.status !== "discharged") {
        const card = await issueCard(tx, row!.id, prefix, c.var.userId);
        await tx.insert(auditEvents).values(audit(c, "create", "card", card.id, row!.id, { card: card.shortCode }));
      }
      return loadDetail(tx, row!.id);
    });
    return c.json(created, 201);
  });

  r.patch("/clients/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const raw = await c.req.json().catch(() => null);
    const input = parseClient(raw, false);
    const prefix = cardPlace ? (await cardPlace(c)).prefix : null;
    const updated = await inTenant(c, async (tx) => {
      const [was] = await tx.select().from(clients).where(eq(clients.id, id));
      if (!was) return null;
      if (input.bcbaId && was.bcbaId !== input.bcbaId) await guardAssignment(tx, input.bcbaId, acknowledges(raw));
      if (input.facilityId !== was.facilityId) await activeFacility(tx, input.facilityId);
      const dischargedAt = input.status === undefined ? {} : { dischargedAt: input.status === "discharged" ? sql`current_date` : null };
      const address = { addressLine: input.addressLine ?? was.addressLine, city: input.city ?? was.city, zip: input.zip ?? was.zip };
      const addressChanged =
        (input.addressLine !== undefined && input.addressLine !== was.addressLine) ||
        (input.city !== undefined && input.city !== was.city) ||
        (input.zip !== undefined && input.zip !== was.zip);
      const point = addressChanged ? await pointOf(address) : {};
      const [row] = await tx
        .update(clients)
        .set({ ...input, ...dischargedAt, ...point, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(clients.id, id))
        .returning({ id: clients.id });
      if (!row) return null;
      // CLIENT-06: discharging ends the client's open authorizations and turns their card off at once.
      if (input.status === "discharged") {
        await tx.update(authorizations).set({ status: "ended" }).where(and(eq(authorizations.clientId, id), ne(authorizations.status, "ended")));
        for (const ended of await endCard(tx, id, "discharged")) await tx.insert(auditEvents).values(audit(c, "update", "card", ended.id, id, { reason: "discharged" }));
      }
      // A client taken back gets a new card: the old one stays off.
      if (was.status === "discharged" && input.status !== undefined && input.status !== "discharged" && prefix) {
        const card = await issueCard(tx, id, prefix, c.var.userId);
        await tx.insert(auditEvents).values(audit(c, "create", "card", card.id, id, { card: card.shortCode }));
      }
      await tx.insert(auditEvents).values(audit(c, "update", "client", id, id, { fields: Object.keys(input) }));
      return loadDetail(tx, id);
    });
    return updated ? c.json(updated) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // AUTH-01, AUTH-02: the service must be one the client's Regional Center has vendored.
  r.post("/clients/:id/authorizations", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseAuthorization(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const [client] = await tx.select().from(clients).where(eq(clients.id, id));
      if (!client) return null;
      const [svc] = await tx.select().from(vendorServices).where(eq(vendorServices.id, input.vendorServiceId));
      if (!svc || svc.regionalCenterId !== client.regionalCenterId) {
        throw new Invalid("Choose a service vendored with this client's Regional Center");
      }
      const [row] = await tx.insert(authorizations).values({ ...input, clientId: id, createdBy: c.var.userId }).returning({ id: authorizations.id });
      await tx.insert(auditEvents).values(audit(c, "create", "authorization", row!.id, id));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail, 201) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // AUTH-06: mark that a renewal was asked for, with when and who.
  r.post("/clients/:id/authorizations/:authId/renewal", async (c) => {
    const { id, authId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(authId)) return fail(c, 404, "NOT_FOUND", "No authorization with that ID");
    // An empty body only marks the request. A body writes down what was asked for, and may be sent again to change it.
    const ask = parseRenewalRequest(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(authorizations)
        .set({
          status: "renewal_requested",
          renewalRequestedAt: sql`coalesce(${authorizations.renewalRequestedAt}, now())`,
          renewalRequestedBy: sql`coalesce(${authorizations.renewalRequestedBy}, ${c.var.userId}::uuid)`,
        })
        .where(
          and(
            eq(authorizations.id, authId),
            eq(authorizations.clientId, id),
            ask ? ne(authorizations.status, "ended") : eq(authorizations.status, "active"),
          ),
        )
        .returning({ id: authorizations.id });
      if (!row) return null;
      if (ask) await tx.insert(renewalRequests).values({ authorizationId: authId, clientId: id, ...ask, requestedBy: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "authorization", authId, id, { status: "renewal_requested", ...(ask ? { request: true } : {}) }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail) : fail(c, 404, "NOT_FOUND", "No active authorization with that ID");
  });

  // AUTH-06, D-54: a starting point for the renewal panel: units at the rate used so far, the next period, the coordinator, and the words to send.
  r.get("/clients/:id/authorizations/:authId/renewal-draft", async (c) => {
    const { id, authId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(authId)) return fail(c, 404, "NOT_FOUND", "No authorization with that ID");
    const body = await inTenant(c, async (tx): Promise<RenewalDraft | null> => {
      const [row] = await tx
        .select({ a: authorizations, service: vendorServices, client: clients })
        .from(authorizations)
        .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        .innerJoin(clients, eq(clients.id, authorizations.clientId))
        .where(and(eq(authorizations.id, authId), eq(authorizations.clientId, id)));
      if (!row) return null;
      const [d] = await tx.execute<{ today: string }>(sql`select app.viewer_today()::text as today`);
      const { a, service, client } = row;
      const length = daysBetween(a.startDate, a.endDate) + 1;
      const usedDays = Math.min(daysBetween(a.startDate, d!.today) + 1, length);
      const weeklyRate = a.unitsUsed > 0 && usedDays > 0 ? Math.round((a.unitsUsed / usedDays) * 7 * 10) / 10 : null;
      const suggested = weeklyRate ? Math.ceil(((a.unitsUsed / usedDays) * length) * 4) / 4 : a.unitsAuthorized;
      const asked = (await renewalRequestsFor(tx, [a.id])).get(a.id) ?? null;
      const ask = asked ?? { units: suggested, startDate: plusDays(a.endDate, 1), endDate: plusDays(a.endDate, length), reason: null };
      await tx.insert(auditEvents).values(audit(c, "view", "authorization", authId, id, { renewalDraft: true }));
      return {
        units: suggested,
        startDate: plusDays(a.endDate, 1),
        endDate: plusDays(a.endDate, length),
        weeklyRate,
        coordinator: { name: client.coordinatorName, email: client.coordinatorEmail, phone: client.coordinatorPhone },
        text: renewalText({ client, auth: a, service, ask, coordinator: client.coordinatorName }),
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No authorization with that ID");
  });

  // AUTH-07: terms are never overwritten. A change adds a new version, ends the old one and
  // moves the visits not yet billed onto the new one. Billed visits stay where they were billed.
  r.post("/clients/:id/authorizations/:authId/versions", async (c) => {
    const { id, authId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(authId)) return fail(c, 404, "NOT_FOUND", "No authorization with that ID");
    const terms = parseAuthorizationTerms(await c.req.json().catch(() => null));
    const detail = await inTenant(c, async (tx) => {
      const [old] = await tx
        .select()
        .from(authorizations)
        .where(and(eq(authorizations.id, authId), eq(authorizations.clientId, id), ne(authorizations.status, "ended")))
        .for("update");
      if (!old) return null;
      if (
        terms.number === old.number &&
        terms.startDate === old.startDate &&
        terms.endDate === old.endDate &&
        terms.unitsAuthorized === old.unitsAuthorized
      ) {
        throw new Invalid("Change at least one term to add a new version");
      }
      if (terms.unitsAuthorized < old.unitsUsed) {
        throw new Invalid(`Units must be at least ${old.unitsUsed}, the units already used`);
      }
      const [outside] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(visits)
        .where(
          and(
            eq(visits.authorizationId, old.id),
            isNull(visits.invoiceLineId),
            ne(visits.status, "cancelled"),
            or(sql`${dayOf(visits.scheduledStart)} < ${terms.startDate}`, sql`${dayOf(visits.scheduledStart)} > ${terms.endDate}`),
          ),
        );
      if (outside!.n > 0) {
        throw new Invalid(
          outside!.n === 1
            ? "1 visit not yet billed falls outside the new dates. Move or cancel it first."
            : `${outside!.n} visits not yet billed fall outside the new dates. Move or cancel them first.`,
        );
      }
      await tx.update(authorizations).set({ status: "ended" }).where(eq(authorizations.id, old.id));
      const [row] = await tx
        .insert(authorizations)
        .values({
          ...terms,
          clientId: id,
          vendorServiceId: old.vendorServiceId,
          unitsUsed: old.unitsUsed,
          status: old.status,
          renewalRequestedAt: old.renewalRequestedAt,
          renewalRequestedBy: old.renewalRequestedBy,
          version: old.version + 1,
          supersedesId: old.id,
          createdBy: c.var.userId,
        })
        .returning({ id: authorizations.id });
      await tx
        .update(visits)
        .set({ authorizationId: row!.id })
        .where(and(eq(visits.authorizationId, old.id), isNull(visits.invoiceLineId)));
      await tx.insert(auditEvents).values(audit(c, "create", "authorization", row!.id, id, { version: old.version + 1, replaced: old.id }));
      return loadDetail(tx, id);
    });
    return detail ? c.json(detail, 201) : fail(c, 404, "NOT_FOUND", "No open authorization with that ID");
  });

  return r;
}
