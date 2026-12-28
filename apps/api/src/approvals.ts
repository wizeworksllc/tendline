// Approvals (APPR-01 to APPR-05): the review queue, and approving, sending back
// or reopening a visit. Each decision is a new row in app.approvals, so the
// history stays. Units move onto the authorization only when a visit is approved.
import { Hono, type Context } from "hono";
import { and, eq, gte, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { approvals, auditEvents, authorizations, clientPlaces, notifications, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { metersBetween } from "@tendline/domain";
import { agencyRules } from "./holidays.ts";
import {
  APPROVAL_SORT_START,
  APPROVAL_VIEWS,
  approvalSorts,
  VISIT_PAGE_VIEWS,
  visitPageSorts,
  visitPageStart,
  type VisitPage,
  type VisitPageView,
  listSort,
  booksOnlyOwn,
  AUTO_APPROVED_DAYS,
  type ApprovalEntry,
  type ApprovalItem,
  type ApprovalList,
  type ApprovalSort,
  type ApprovalView,
  type ListSort,
  type ServiceLogAttention,
  type ServiceLogPeople,
  type VisitDetail,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid, parseApproval, parseClientPlace, parseListSearch, parseSearchWords } from "./parse.ts";
import { latestOf, narrowed, narrowOf, noticesOf, peopleMatching, personAsked, type NarrowedTo } from "./service-log-parts.ts";
import { HAS_SERVICE_LOG, inOrder, LOG_ORDER, pageOf, regionFilter, regionsOf, rowsQuery, serviceLogPage, summaryOut, visitDetail, visitsCsv, type PageAsked, type Row } from "./visits.ts";
import { addDays, dayStart, viewerToday } from "./time.ts";

/** D-155: what is still to do first: not submitted, sent back, to review, then approved and billed. */
const STATUS_ORDER = sql`case when ${visits.status} in ('scheduled', 'in_progress') then 0 when ${visits.status} = 'sent_back' then 1 when ${visits.status} = 'submitted' then 2 when ${visits.status} = 'approved' and ${visits.invoiceLineId} is null then 3 else 4 end`;
/** APPR-02: when a visit started waiting: the decision that sent it back or reopened it, or else its check-out or booked end. */
const WAITING_SINCE = sql`coalesce((select case when a.decision in ('sent_back', 'reopened') then a.decided_at end from app.approvals a where a.visit_id = ${visits.id} order by a.decided_at desc limit 1), ${visits.checkOutAt}, ${visits.scheduledEnd})`;
/** The longest wait is the earliest start, so it runs the other way. */
const orderOf = ({ key, down }: ListSort<ApprovalSort>): SQL[] => (key === "waiting" ? inOrder([WAITING_SINCE], !down) : key === "status" ? inOrder([STATUS_ORDER], down) : inOrder(LOG_ORDER[key], down));

/** D-146: a visit that happened and has no submitted log: checked out, or its booked time passed with no check-in. */
const NO_SUBMITTED_LOG = or(and(eq(visits.status, "in_progress"), isNotNull(visits.checkOutAt)), and(eq(visits.status, "scheduled"), sql`${visits.scheduledEnd} <= now()`));

/** Which view of the approvals page a visit is under besides All and Approved, if any. */
function viewOf(r: Row, last: ApprovalEntry | null, since: number): Exclude<ApprovalView, "all" | "approved"> | null {
  if (r.v.status === "submitted") return "review";
  if (r.v.status === "in_progress" || r.v.status === "scheduled") return "todo";
  if (r.v.status === "sent_back") return "sent_back";
  if (r.v.status === "approved" && last?.decision === "auto_approved" && Date.parse(`${last.at.day}T00:00:00Z`) >= since) return "auto";
  return null;
}

export function approvalRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // ?view=review|todo|sent_back|approved|auto|all  ?month=YYYY-MM  ?service=<kind>  ?staff=<id>  ?client=<id>  ?who=consultant|supervisor  ?facility=<id>  ?center=<id>  ?customer=<id> (D-161)  ?sort=  ?size=  ?page= (D-155).
  // Without a sort, what waits longest is first, so nothing waits at the bottom; without a size, every row comes.
  // All is every service log, however old, the newest first (D-139). It holds the reader's own too.
  r.get("/approvals", async (c) => {
    if (booksOnlyOwn(c.var.roles) && c.var.userId) return fail(c, 403, "FORBIDDEN", "Your role can't open the agency's service logs");
    const view = APPROVAL_VIEWS.find((x) => x === c.req.query("view")) ?? "review";
    return c.json(await list(c, view, narrowOf((k) => c.req.query(k)), listSort(c.req.query("sort"), approvalSorts(view), APPROVAL_SORT_START[view]), pageOf(c.req.query("page"), c.req.query("size"))));
  });

  // D-161: the same list by words typed, on a record's Service logs tab. They go in the body, never a URL.
  r.post("/approvals/list", async (c) => {
    if (booksOnlyOwn(c.var.roles) && c.var.userId) return fail(c, 403, "FORBIDDEN", "Your role can't open the agency's service logs");
    const { q, get } = parseListSearch(await c.req.json().catch(() => null));
    const view = APPROVAL_VIEWS.find((x) => x === get("view")) ?? "all";
    return c.json(await list(c, view, { ...narrowOf(get), q }, listSort(get("sort"), approvalSorts(view), APPROVAL_SORT_START[view]), pageOf(get("page"), get("size"))));
  });

  // D-154: what the notice pill lists: the visits with no submitted log and the ones sent back, whatever month they are in.
  r.get("/approvals/attention", async (c) => {
    if (booksOnlyOwn(c.var.roles) && c.var.userId) return fail(c, 403, "FORBIDDEN", "Your role can't open the agency's service logs");
    return c.json(
      await inTenant(c, async (tx): Promise<ServiceLogAttention> => {
        const groups = await noticesOf(tx, { todo: NO_SUBMITTED_LOG!, sent_back: eq(visits.status, "sent_back") });
        await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "approvals_attention", count: groups.reduce((n, g) => n + g.items.length, 0) }));
        // Nobody approves their own visit, so it never waits for them.
        const review = await tx.$count(visits, and(eq(visits.status, "submitted"), c.var.userId ? ne(visits.staffId, c.var.userId) : undefined));
        return { review, groups };
      }),
    );
  });

  // The individuals with a visit, by words typed: a name or a UCI. They go in the body, never a URL or an access log.
  r.post("/approvals/search", async (c) => {
    if (booksOnlyOwn(c.var.roles) && c.var.userId) return fail(c, 403, "FORBIDDEN", "Your role can't open the agency's service logs");
    const { q } = parseSearchWords(await c.req.json().catch(() => null));
    return c.json(
      await inTenant(c, async (tx): Promise<ServiceLogPeople> => {
        const people = await peopleMatching(tx, q);
        await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "approvals_search", count: people.length }));
        return { people };
      }),
    );
  });

  // D-169: Visits: every visit, booked to billed, with where its service log stands. The same filters as the logs, and ?region=.
  r.get("/visits/list", async (c) => {
    if (booksOnlyOwn(c.var.roles) && c.var.userId) return fail(c, 403, "FORBIDDEN", "Your role can't open the agency's visits");
    const view = VISIT_PAGE_VIEWS.find((x) => x === c.req.query("view")) ?? "all";
    const sort = listSort(c.req.query("sort"), visitPageSorts(view), visitPageStart(view));
    return c.json(
      await inTenant(c, async (tx): Promise<VisitPage> => {
        const { fits, of } = await visitViews(c, tx);
        const [n] = await tx
          .select(Object.fromEntries(VISIT_PAGE_VIEWS.map((v) => [v, sql<number>`(count(*) filter (where ${of[v] ?? sql`true`}))::int`])) as Record<VisitPageView, SQL<number>>)
          .from(visits)
          .where(fits);
        const own = c.var.userId ? await tx.$count(visits, and(eq(visits.status, "submitted"), eq(visits.staffId, c.var.userId), fits)) : 0;
        const shown = await serviceLogPage(tx, and(fits, of[view]), pageOf(c.req.query("page"), c.req.query("size")), orderOf(sort));
        const latest = await latestOf(tx, shown.rows.map((x) => x.v.id));
        await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "visits", view, count: shown.rows.length }));
        return {
          items: shown.rows.map((x) => ({ ...summaryOut(x), last: latest.get(x.v.id) ?? null })),
          counts: n!,
          page: shown.page,
          total: shown.total,
          ownWaiting: own,
          client: await personAsked(tx, c.req.query("client")),
          regions: await regionsOf(tx),
        };
      }),
    );
  });

  // The same visits as a spreadsheet, as the filters leave them. An export of client names: audited as one.
  r.get("/visits/list/export", async (c) => {
    if (booksOnlyOwn(c.var.roles) && c.var.userId) return fail(c, 403, "FORBIDDEN", "Your role can't open the agency's visits");
    const view = VISIT_PAGE_VIEWS.find((x) => x === c.req.query("view")) ?? "all";
    const csv = await inTenant(c, async (tx) => {
      const { fits, of } = await visitViews(c, tx);
      const rows = await rowsQuery(tx, and(fits, of[view]));
      await tx.insert(auditEvents).values(audit(c, "export", "visit", null, null, { list: "visits", view, count: rows.length, format: "csv" }));
      const [z] = await tx.execute<{ zone: string }>(sql`select app.viewer_zone() as zone`);
      return visitsCsv(rows.map(summaryOut), z!.zone);
    });
    const month = /^20\d{2}-(0[1-9]|1[0-2])$/.test(c.req.query("month") ?? "") ? c.req.query("month") : "all";
    // The month only in the name: never a client.
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="visits-${month}.csv"`, "Cache-Control": "private, no-store" } });
  });

  /** The visits the filters leave, and what each status holds. Nobody approves their own visit, so it never waits for them (APPR-02). */
  async function visitViews(c: Context<Env>, tx: Tx) {
    const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
    const lately = tx
      .select({ id: approvals.visitId })
      .from(approvals)
      .where(and(eq(approvals.decision, "auto_approved"), gte(approvals.decidedAt, dayStart(addDays(today!.d, -AUTO_APPROVED_DAYS)))));
    const of: Record<VisitPageView, SQL | undefined> = {
      all: undefined,
      booked: and(eq(visits.status, "scheduled"), sql`${visits.scheduledEnd} > now()`),
      now: and(eq(visits.status, "in_progress"), isNull(visits.checkOutAt)),
      todo: NO_SUBMITTED_LOG,
      review: and(eq(visits.status, "submitted"), c.var.userId ? ne(visits.staffId, c.var.userId) : undefined),
      sent_back: eq(visits.status, "sent_back"),
      approved: inArray(visits.status, ["approved", "billed", "locked"]),
      auto: and(eq(visits.status, "approved"), inArray(visits.id, lately)),
      billed: or(inArray(visits.status, ["billed", "locked"]), and(eq(visits.status, "approved"), isNotNull(visits.invoiceLineId))),
      missed: eq(visits.status, "missed"),
      cancelled: eq(visits.status, "cancelled"),
    };
    return { fits: and(narrowed(tx, narrowOf((k) => c.req.query(k))), regionFilter(tx, c.req.query("region")?.slice(0, 80) || undefined)), of };
  }

  async function list(c: Context<Env>, view: ApprovalView, by: NarrowedTo, sort: ListSort<ApprovalSort>, page: PageAsked): Promise<ApprovalList> {
    return inTenant(c, async (tx): Promise<ApprovalList> => {
      // "Auto-approved lately" counts days on the reader's clock, like the dates they see.
      const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const firstDay = addDays(today!.d, -AUTO_APPROVED_DAYS);
      const since = Date.parse(`${firstDay}T00:00:00Z`);
      const recentAuto = tx
        .select({ id: approvals.visitId })
        .from(approvals)
        .where(and(eq(approvals.decision, "auto_approved"), gte(approvals.decidedAt, dayStart(firstDay))));
      const fits = narrowed(tx, by);
      const rows = await rowsQuery(
        tx,
        and(
          or(inArray(visits.status, ["submitted", "sent_back"]), NO_SUBMITTED_LOG, and(eq(visits.status, "approved"), inArray(visits.id, recentAuto))),
          fits,
        ),
      );
      const latest = await latestOf(tx, rows.map((x) => x.v.id));
      // APPR-02: nobody approves their own visit, so it never waits for their review; someone else's list shows it.
      const placed = rows
        .map((x) => ({ x, last: latest.get(x.v.id) ?? null }))
        .map((p) => {
          const v = viewOf(p.x, p.last, since);
          return { ...p, own: v === "review" && p.x.v.staffId === c.var.userId, view: v === "review" && p.x.v.staffId === c.var.userId ? null : v };
        });
      const ownWaiting = placed.filter((p) => p.own).length;
      const every = and(HAS_SERVICE_LOG, fits);
      const approved = and(inArray(visits.status, ["approved", "billed", "locked"]), fits);
      const counts = { review: 0, todo: 0, sent_back: 0, auto: 0, approved: await tx.$count(visits, approved), all: await tx.$count(visits, every) } satisfies Record<ApprovalView, number>;
      for (const p of placed) if (p.view) counts[p.view] += 1;
      const here = placed.filter((p) => p.view === view).map((p) => p.x.v.id);
      const shown = await serviceLogPage(tx, view === "all" ? every : view === "approved" ? approved : inArray(visits.id, here), page, orderOf(sort), view !== "all" && view !== "approved" && view !== "auto");
      const decided = view === "all" || view === "approved" ? await latestOf(tx, shown.rows.map((x) => x.v.id)) : latest;
      const items: ApprovalItem[] = shown.rows.map((x) => ({ ...summaryOut(x), last: decided.get(x.v.id) ?? null }));
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "approvals", view, count: items.length }));
      return { items, counts, page: shown.page, total: shown.total, ownWaiting, client: await personAsked(tx, by.client) };
    });
  }

  /** Record one decision and move the visit on. Throws Invalid when the visit is not in a state for it. */
  async function decide(c: Context<Env>, id: string, decision: "approved" | "sent_back" | "reopened", comment: string | null) {
    return inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const v = await visitDetail(tx, id);
      if (!v) return null;
      const by = c.var.userId;
      const last = v.history.at(-1);
      if (decision === "reopened") {
        if (!(v.status === "approved" || v.status === "billed") || last?.decision !== "auto_approved") throw new Invalid("Only a visit that was approved automatically can be reopened");
        // APPR-06: a visit on an entered invoice is locked.
        const [billed] = await tx.select({ line: visits.invoiceLineId }).from(visits).where(eq(visits.id, id));
        if (billed?.line) throw new Invalid("This visit is on an invoice entered in eBilling, so it is locked");
      } else if (v.status !== "submitted") {
        throw new Invalid("This visit is not waiting for review");
      }
      if (decision === "approved" && by === v.staff.id) throw new Invalid("You cannot approve your own visit. Another BCBA or an Owner approves it.");

      const status = decision === "approved" ? "approved" : decision === "sent_back" ? "sent_back" : "submitted";
      await tx.update(visits).set({ status, updatedAt: new Date(), updatedBy: c.var.userId }).where(eq(visits.id, id));
      const [approval] = await tx.insert(approvals).values({ visitId: id, decision, comment, decidedBy: by }).returning({ id: approvals.id });
      // APPR-03, PLAT-04: the consultant hears that their visit came back. The comment stays on the visit.
      if (decision === "sent_back") {
        await tx.insert(notifications).values({ staffId: v.staff.id, kind: "visit_sent_back", entityId: id, dedupeKey: `visit_sent_back:${approval!.id}` });
      }
      // The authorization counts approved units only.
      const units = v.units ?? 0;
      if (units && decision !== "sent_back") {
        const change = decision === "approved" ? units : -units;
        await tx
          .update(authorizations)
          .set({ unitsUsed: sql`greatest(0, ${authorizations.unitsUsed} + ${change})` })
          .where(eq(authorizations.id, v.authorization.id));
      }
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.client.id, { decision }));
      return visitDetail(tx, id);
    });
  }

  const route = (path: string, decision: "approved" | "sent_back" | "reopened") =>
    r.post(`/visits/:id/${path}`, async (c) => {
      const id = c.req.param("id");
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
      const { comment } = parseApproval(await c.req.json().catch(() => ({})), decision !== "approved");
      const body = await decide(c, id, decision, comment);
      return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
    });
  // VISIT-03, APPR-02: the approver saves where a visit was checked in as one of the client's community places.
  r.post("/visits/:id/save-place", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const { name } = parseClientPlace(await c.req.json().catch(() => ({})));
    const body = await inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const [v] = await tx
        .select({ clientId: visits.clientId, facilityId: visits.facilityId, lat: visits.checkInLat, lng: visits.checkInLng })
        .from(visits)
        .where(eq(visits.id, id));
      if (!v) return null;
      if (v.facilityId) throw new Invalid("This visit is at a facility. Its location is checked at the facility");
      if (v.lat === null || v.lng === null) throw new Invalid("This visit has no check-in location to save");
      const radius = (await agencyRules(tx)).checkInRadiusMeters;
      const near = (await tx.select({ name: clientPlaces.name, lat: clientPlaces.lat, lng: clientPlaces.lng }).from(clientPlaces).where(eq(clientPlaces.clientId, v.clientId))).find(
        (p) => metersBetween(p, { lat: v.lat!, lng: v.lng! }) <= radius,
      );
      if (near) throw new Invalid(`This place is already saved as ${near.name}`);
      await tx.insert(clientPlaces).values({ clientId: v.clientId, name, lat: v.lat, lng: v.lng, visitId: id, createdBy: c.var.userId ?? null });
      // The audit row says a place was saved, never its name or where it is.
      await tx.insert(auditEvents).values(audit(c, "update", "client", v.clientId, v.clientId, { place: "saved", visit: id }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  route("approve", "approved");
  route("send-back", "sent_back");
  route("reopen", "reopened");

  return r;
}
