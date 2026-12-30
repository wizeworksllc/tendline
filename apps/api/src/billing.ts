// Regional Center billing (BILL-01 to BILL-06). The worksheet for a center's
// month is built from its visits on every read (@tendline/db worksheetFor).
// Marking it entered keeps it as an invoice and locks its visits (APPR-06);
// after that, a visit approved late for the month shows as held, to add as a
// correction in eBilling. Client names appear only in the response body, never
// in a URL or the audit detail.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import {
  agencySettings,
  auditEvents,
  authorizations,
  clients,
  enterInvoice,
  invoiceLines,
  invoices,
  regionalCenters,
  staff,
  vendorServices,
  visits,
  withTenant,
  worksheetFor,
  type Db,
  type Tx,
} from "@tendline/db";
import { monthStart, nextMonth, previousMonth, type HeldVisit } from "@tendline/domain";
import { BILLING_ENTER_MONTHS, BILLING_GRID_MONTHS } from "@tendline/contracts";
import type { BillingCenterMonth, BillingHome, BillingOverview, BillingState, HeldLine, InvoiceSummary, Worksheet, WorksheetLineOut } from "@tendline/contracts";
import { worksheetPdf, xlsx, type XlsxCell, type AgencyArt } from "@tendline/documents";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid, parseInvoiceEnter, parsePayment } from "./parse.ts";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const round2 = (n: number) => Math.round(n * 100) / 100;
const shortDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

type Center = typeof regionalCenters.$inferSelect;
type Invoice = typeof invoices.$inferSelect;

/** The agency's today (D-26): the billing month is the agency's, wherever the reader is. */
export async function agencyToday(tx: Tx): Promise<string> {
  const [t] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  return t!.today;
}

function invoiceOut(i: Invoice, enteredBy: string | null): InvoiceSummary {
  return {
    id: i.id,
    enteredOn: i.enteredOn,
    enteredBy,
    lines: i.lines,
    units: i.units,
    amountCents: i.amountCents,
    paidCents: i.paidCents,
    paidOn: i.paidOn,
    paymentNote: i.paymentNote,
  };
}

async function invoicesFor(tx: Tx, month: string): Promise<Map<string, InvoiceSummary>> {
  const rows = await tx
    .select({ i: invoices, by: staff.name })
    .from(invoices)
    .leftJoin(staff, eq(staff.id, invoices.enteredBy))
    .where(eq(invoices.month, monthStart(month)));
  return new Map(rows.map((r) => [r.i.regionalCenterId, invoiceOut(r.i, r.by)]));
}

const stateOf = (invoice: InvoiceSummary | null, monthOver: boolean): BillingState =>
  invoice ? (invoice.paidCents !== null ? "paid" : "entered") : monthOver ? "ready" : "draft";

/** A center's month: the live worksheet, and the invoice if it was entered. Lines found after entry are held. */
async function centerMonth(tx: Tx, center: Center, month: string, invoice: InvoiceSummary | null, monthOver: boolean) {
  const live = await worksheetFor(tx, center.id, month);
  const held: (HeldVisit & { units: number })[] = [...live.held];
  if (invoice) {
    // Visits approved after the invoice was entered: not on it, so they wait for a correction.
    const late = live.lines.flatMap((l) => l.visitIds);
    if (late.length) {
      const rows = await tx.select({ id: visits.id, units: visits.units }).from(visits).where(inArray(visits.id, late));
      for (const l of live.lines) {
        for (const id of l.visitIds) {
          const u = rows.find((r) => r.id === id)?.units ?? 0;
          held.push({ visitId: id, clientId: l.clientId, authorizationId: l.authorizationId, day: "", units: u, reason: "after_entry" });
        }
      }
    }
  }
  const summary: BillingCenterMonth = {
    center: { id: center.id, name: center.name, shortName: center.shortName, layoutChecked: center.layoutCheckedOn !== null },
    state: stateOf(invoice, monthOver),
    lines: invoice ? invoice.lines : live.lines.length,
    held: held.length,
    units: invoice ? invoice.units : round2(live.lines.reduce((s, l) => s + l.units, 0)),
    amountCents: invoice ? invoice.amountCents : live.lines.reduce((s, l) => s + l.amountCents, 0),
    invoice,
  };
  return { summary, live, held };
}

/** Names, dates and authorization numbers for held visits. */
async function heldOut(tx: Tx, held: HeldVisit[], center: Center): Promise<HeldLine[]> {
  if (!held.length) return [];
  const rows = await tx
    .select({
      id: visits.id,
      // The service date: the agency's day (D-26).
      day: sql<string>`to_char(coalesce(${visits.checkInAt}, ${visits.scheduledStart}), 'YYYY-MM-DD')`,
      status: visits.status,
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
      authorization: { id: authorizations.id, number: authorizations.number, startDate: authorizations.startDate, endDate: authorizations.endDate },
    })
    .from(visits)
    .innerJoin(clients, eq(clients.id, visits.clientId))
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .where(inArray(visits.id, held.map((h) => h.visitId)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return held
    .map((h): HeldLine | null => {
      const r = byId.get(h.visitId);
      if (!r) return null;
      return {
        visitId: h.visitId,
        client: r.client,
        center: { id: center.id, shortName: center.shortName, name: center.name },
        authorization: r.authorization,
        day: r.day,
        units: h.units,
        reason: h.reason,
        visitStatus: r.status,
      };
    })
    .filter((h): h is HeldLine => h !== null)
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** The lines in the order the center's own invoice has them: by individual, or by service and then individual. */
function lineOrder(l: WorksheetLineOut, grouping: Center["worksheetGrouping"]): string {
  const who = `${l.client.lastName} ${l.client.firstName}`;
  const code = `${l.service.serviceCode} ${l.service.subCode ?? ""}`;
  return grouping === "service" ? `${code} ${who}` : `${who} ${code}`;
}

/** D-114: where these centers stand in each of the last months, newest first. The first is this month so far, unless skipped. */
export async function centerMonths(tx: Tx, centers: Center[], count: number, skip = 0): Promise<{ month: string; centers: BillingCenterMonth[] }[]> {
  const thisMonth = (await agencyToday(tx)).slice(0, 7);
  let month = thisMonth;
  for (let n = 0; n < skip; n++) month = previousMonth(month);
  const out: { month: string; centers: BillingCenterMonth[] }[] = [];
  for (; out.length < count; month = previousMonth(month)) {
    const entered = await invoicesFor(tx, month);
    const summaries: BillingCenterMonth[] = [];
    for (const c of centers) summaries.push((await centerMonth(tx, c, month, entered.get(c.id) ?? null, month < thisMonth)).summary);
    out.push({ month, centers: summaries });
  }
  return out;
}

export interface BillingOptions {
  /** The agency's name for a file's heading, when its legal name is not set. */
  agencyName: (c: Context<Env>) => Promise<string>;
  /** WEB-08: the agency's logo, icon and wordmark for the PDF. */
  art: (c: Context, tx: Tx) => Promise<AgencyArt>;
}

const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const unitsText = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const serviceCodeOf = (s: WorksheetLineOut["service"]) => (s.subCode ? `${s.serviceCode}-${s.subCode}` : s.serviceCode);
const dayNumber = (iso: string) => Number(iso.slice(8, 10));

/** BILL-08: the worksheet as a spreadsheet: one row per line, then a column for each day of the month. */
export function worksheetSheet(w: Worksheet, agency: string): Uint8Array {
  const daysInMonth = new Date(Date.UTC(Number(w.month.slice(0, 4)), Number(w.month.slice(5, 7)), 0)).getUTCDate();
  const dayCols = Array.from({ length: daysInMonth }, (_, i) => String(i + 1));
  const header = ["Last name", "First name", "UCI", "Authorization", "Service", "Service code", "Vendor number", "Unit", ...dayCols, "Units", "Rate", "Amount"];
  const rows: XlsxCell[][] = w.lines.map((l) => {
    const byDay = new Map(l.days.map((d) => [dayNumber(d.day), d.units]));
    return [
      l.client.lastName,
      l.client.firstName,
      l.client.uci ?? "",
      l.authorization.number,
      l.service.name,
      serviceCodeOf(l.service),
      l.service.vendorNumber,
      l.service.unit,
      ...dayCols.map((_, i) => byDay.get(i + 1) ?? null),
      l.units,
      l.rateCents === null ? null : { cents: l.rateCents },
      { cents: l.amountCents },
    ];
  });
  const footer: XlsxCell[] = ["Total", "", "", "", "", "", "", "", ...dayCols.map(() => null), w.totals.units, null, { cents: w.totals.amountCents }];
  return xlsx({
    name: `${w.center.shortName ?? w.center.name} ${w.month}`,
    title: [`${agency}: billing worksheet`, `${w.center.name}, ${monthName(w.month)}`],
    header,
    rows,
    footer,
    widths: [16, 14, 12, 16, 28, 12, 14, 8, ...dayCols.map(() => 5), 8, 10, 12],
  });
}

export function billingRoutes(db: Db, opts: BillingOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /** The month asked for, or this month. A month still to come is refused. */
  function monthOf(c: Context<Env>, today: string): string {
    const m = c.req.query("month") ?? c.req.param("month") ?? today.slice(0, 7);
    if (!MONTH.test(m)) throw new Invalid("Month must be written YYYY-MM");
    if (m > today.slice(0, 7)) throw new Invalid("That month has not started yet");
    return m;
  }

  const activeCenters = (tx: Tx) => tx.select().from(regionalCenters).where(eq(regionalCenters.active, true)).orderBy(asc(regionalCenters.name));

  // GET /billing?month=YYYY-MM: every center's worksheet for the month, the held visits, and last month's entry and payment.
  r.get("/billing", async (c) => {
    const body = await inTenant(c, async (tx): Promise<BillingOverview> => {
      const today = await agencyToday(tx);
      const month = monthOf(c, today);
      const before = previousMonth(month);
      const centers = await activeCenters(tx);
      const [now, then] = await Promise.all([invoicesFor(tx, month), invoicesFor(tx, before)]);
      const monthOver = today >= monthStart(nextMonth(month));
      const rows = [];
      const held: HeldLine[] = [];
      const previous: BillingCenterMonth[] = [];
      const current = month === today.slice(0, 7);
      for (const center of centers) {
        const m = await centerMonth(tx, center, month, now.get(center.id) ?? null, monthOver);
        rows.push(m.summary);
        held.push(...(await heldOut(tx, m.held, center)));
        const p = await centerMonth(tx, center, before, then.get(center.id) ?? null, true);
        previous.push(p.summary);
        // NAV-06: in the current month, last month's held visits stay in the list until that month is entered, as the sidebar counts them.
        if (current && !then.has(center.id)) held.push(...(await heldOut(tx, p.held, center)));
      }
      held.sort((a, b) => a.day.localeCompare(b.day));
      await tx.insert(auditEvents).values(audit(c, "view", "invoice", null, null, { list: "billing", month, held: held.length }));
      return { month, today, monthOver, centers: rows, held, previous: { month: before, centers: previous.filter((p) => p.lines || p.held || p.invoice) } };
    });
    return c.json(body);
  });

  // GET /billing/home?to=YYYY-MM: BILL-05, BILL-06 (D-107). The Billing home: every center for the months up to `to`
  // (this month when left out), the ended months still to enter, the held visits and what is entered but not paid.
  r.get("/billing/home", async (c) => {
    const asked = c.req.query("to");
    if (asked !== undefined && !MONTH.test(asked)) return fail(c, 400, "VALIDATION", "Month must be written YYYY-MM");
    const body = await inTenant(c, async (tx): Promise<BillingHome> => {
      const today = await agencyToday(tx);
      const current = today.slice(0, 7);
      const to = asked && asked < current ? asked : current;
      const centers = await activeCenters(tx);
      const over = (m: string) => today >= monthStart(nextMonth(m));
      // Each month is read once, though the grid, the To do and the held list share months.
      const invoicesOf = new Map<string, Map<string, InvoiceSummary>>();
      const months = new Map<string, Awaited<ReturnType<typeof centerMonth>>>();
      async function monthOf(center: Center, m: string) {
        if (!invoicesOf.has(m)) invoicesOf.set(m, await invoicesFor(tx, m));
        const key = `${center.id} ${m}`;
        if (!months.has(key)) months.set(key, await centerMonth(tx, center, m, invoicesOf.get(m)!.get(center.id) ?? null, over(m)));
        return months.get(key)!;
      }
      const back = (from: string, n: number) => Array.from({ length: n }, (_, i) => i).reduce<string[]>((a, i) => [...a, i ? previousMonth(a[i - 1]!) : from], []);
      const grid: BillingHome["months"] = [];
      for (const m of back(to, BILLING_GRID_MONTHS)) {
        const rows: BillingCenterMonth[] = [];
        for (const center of centers) rows.push((await monthOf(center, m)).summary);
        grid.push({ month: m, monthOver: over(m), centers: rows });
      }
      const toEnter: BillingHome["toEnter"] = [];
      for (const m of back(previousMonth(current), BILLING_ENTER_MONTHS).reverse()) {
        for (const center of centers) {
          const s = (await monthOf(center, m)).summary;
          if (!s.invoice && s.lines) toEnter.push({ ...s, month: m });
        }
      }
      // The same held visits as GET /billing for this month, so the page, the sidebar and Today agree (NAV-06).
      const held: HeldLine[] = [];
      const before = previousMonth(current);
      for (const center of centers) {
        held.push(...(await heldOut(tx, (await monthOf(center, current)).held, center)));
        const p = await monthOf(center, before);
        if (!p.summary.invoice) held.push(...(await heldOut(tx, p.held, center)));
      }
      held.sort((a, b) => a.day.localeCompare(b.day));
      const unpaid = await tx
        .select({ month: invoices.month, enteredOn: invoices.enteredOn, amountCents: invoices.amountCents, center: { id: regionalCenters.id, name: regionalCenters.name, shortName: regionalCenters.shortName } })
        .from(invoices)
        .innerJoin(regionalCenters, eq(regionalCenters.id, invoices.regionalCenterId))
        .where(isNull(invoices.paidCents))
        .orderBy(asc(invoices.month), asc(regionalCenters.name));
      const waiting = unpaid.map((u) => ({ ...u, month: String(u.month).slice(0, 7) }));
      await tx.insert(auditEvents).values(audit(c, "view", "invoice", null, null, { list: "billing_home", to, held: held.length }));
      return { today, to, months: grid, toEnter, held, waiting };
    });
    return c.json(body);
  });

  // GET /billing/:centerId?month=YYYY-MM: one worksheet, line by line, with the visits behind each line.
  /** One center's worksheet for the month asked for, line by line. Null when there is no such center. Not audited here. */
  async function worksheetOf(c: Context<Env>, tx: Tx, centerId: string): Promise<Worksheet | null> {
      const today = await agencyToday(tx);
      const month = monthOf(c, today);
      const [center] = await tx.select().from(regionalCenters).where(eq(regionalCenters.id, centerId));
      if (!center) return null;
      const invoice = (await invoicesFor(tx, month)).get(center.id) ?? null;
      const monthOver = today >= monthStart(nextMonth(month));
      const m = await centerMonth(tx, center, month, invoice, monthOver);

      // The lines: as entered, or as they stand today.
      const source = invoice
        ? (await tx.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, invoice.id))).map((l) => ({ ...l, lineId: l.id, visitIds: [] as string[], duplicateDays: [] as string[] }))
        : m.live.lines.map((l) => ({ ...l, lineId: null as string | null }));
      if (invoice && source.length) {
        const billed = await tx
          .select({ id: visits.id, line: visits.invoiceLineId })
          .from(visits)
          .where(inArray(visits.invoiceLineId, source.map((l) => l.lineId!)))
          .orderBy(asc(sql`coalesce(${visits.checkInAt}, ${visits.scheduledStart})`));
        for (const b of billed) source.find((l) => l.lineId === b.line)?.visitIds.push(b.id);
      }
      const allVisits = source.flatMap((l) => l.visitIds);
      const visitRows = allVisits.length
        ? await tx
            .select({ id: visits.id, day: sql<string>`to_char(coalesce(${visits.checkInAt}, ${visits.scheduledStart}), 'YYYY-MM-DD')`, units: visits.units })
            .from(visits)
            .where(inArray(visits.id, allVisits))
        : [];
      const visitOf = new Map(visitRows.map((v) => [v.id, { id: v.id, day: v.day, units: v.units ?? 0 }]));
      const authIds = source.map((l) => l.authorizationId);
      const details = authIds.length
        ? await tx
            .select({
              auth: { id: authorizations.id, number: authorizations.number, startDate: authorizations.startDate, endDate: authorizations.endDate, unitsAuthorized: authorizations.unitsAuthorized },
              client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci },
              // A Regional Center's service always has a vendor number (migration 0197).
              service: { name: vendorServices.name, vendorNumber: sql<string>`${vendorServices.vendorNumber}`, serviceCode: vendorServices.serviceCode, subCode: vendorServices.subCode, unit: vendorServices.unit },
            })
            .from(authorizations)
            .innerJoin(clients, eq(clients.id, authorizations.clientId))
            .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
            .where(inArray(authorizations.id, authIds))
        : [];
      const byAuth = new Map(details.map((d) => [d.auth.id, d]));
      const lines: WorksheetLineOut[] = source
        .map((l) => {
          const d = byAuth.get(l.authorizationId)!;
          return {
            client: d.client,
            authorization: d.auth,
            service: d.service,
            days: l.days,
            units: l.units,
            rateCents: l.rateCents,
            amountCents: l.amountCents,
            visits: l.visitIds.flatMap((id) => visitOf.get(id) ?? []).sort((a, b) => a.day.localeCompare(b.day)),
            duplicateDays: l.duplicateDays,
          };
        })
        .sort((a, b) => lineOrder(a, center.worksheetGrouping).localeCompare(lineOrder(b, center.worksheetGrouping)));

      return {
        month,
        today,
        monthOver,
        center: { id: center.id, name: center.name, shortName: center.shortName, layoutChecked: center.layoutCheckedOn !== null, ebillingNotes: center.ebillingNotes },
        state: m.summary.state,
        lines,
        held: await heldOut(tx, m.held, center),
        totals: { lines: m.summary.lines, units: m.summary.units, amountCents: m.summary.amountCents },
        invoice,
      };
  }

  r.get("/billing/:centerId", async (c) => {
    const centerId = c.req.param("centerId");
    if (!UUID.test(centerId)) return fail(c, 404, "NOT_FOUND", "No Regional Center with that ID");
    const body = await inTenant(c, async (tx) => {
      const w = await worksheetOf(c, tx, centerId);
      if (w) await tx.insert(auditEvents).values(audit(c, "view", "invoice", w.invoice?.id ?? null, null, { center: w.center.id, month: w.month, lines: w.lines.length }));
      return w;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No Regional Center with that ID");
  });

  // GET /billing/:centerId/file?month=YYYY-MM&format=xlsx|pdf: BILL-08. The worksheet to keep or to enter
  // from. It names clients, so it is audited as an export and never cached.
  r.get("/billing/:centerId/file", async (c) => {
    const centerId = c.req.param("centerId");
    if (!UUID.test(centerId)) return fail(c, 404, "NOT_FOUND", "No Regional Center with that ID");
    const format = c.req.query("format");
    if (format !== "xlsx" && format !== "pdf") return fail(c, 400, "VALIDATION", "Ask for format=xlsx or format=pdf");
    const out = await inTenant(c, async (tx) => {
      const w = await worksheetOf(c, tx, centerId);
      if (!w) return null;
      const [s] = await tx.select({ legalName: agencySettings.legalName }).from(agencySettings);
      const agency = s?.legalName ?? (await opts.agencyName(c));
      await tx.insert(auditEvents).values(audit(c, "export", "invoice", w.invoice?.id ?? null, null, { center: w.center.id, month: w.month, lines: w.lines.length, format }));
      return { w, agency, art: format === "pdf" ? await opts.art(c, tx) : undefined };
    });
    if (!out) return fail(c, 404, "NOT_FOUND", "No Regional Center with that ID");
    const { w, agency, art } = out;
    const name = `worksheet-${(w.center.shortName ?? w.center.name).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase()}-${w.month}`;
    const bytes =
      format === "xlsx"
        ? worksheetSheet(w, agency)
        : await worksheetPdf({
            agency,
            art,
            center: w.center.name,
            month: monthName(w.month),
            status: w.invoice ? `Entered in eBilling ${shortDate(w.invoice.enteredOn)}` : w.monthOver ? "Ready to enter in eBilling" : "Month still open: lines can change",
            printedOn: shortDate(w.today),
            lines: w.lines.map((l) => ({
              client: `${l.client.lastName}, ${l.client.firstName}`,
              uci: l.client.uci ?? "",
              authorization: l.authorization.number,
              serviceCode: serviceCodeOf(l.service),
              vendorNumber: l.service.vendorNumber,
              days: l.days.map((d) => `${dayNumber(d.day)} (${unitsText(d.units)})`).join(", "),
              units: unitsText(l.units),
              rate: l.rateCents === null ? "No rate" : `${(l.rateCents / 100).toFixed(2)}`,
              amountCents: l.amountCents,
            })),
            totals: { lines: w.totals.lines, units: unitsText(w.totals.units), amountCents: w.totals.amountCents },
          });
    return new Response(bytes as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf",
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `attachment; filename="${name}.${format}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  // POST /billing/:centerId/:month/enter: BILL-05. Keeps the worksheet as entered and locks its visits.
  r.post("/billing/:centerId/:month/enter", async (c) => {
    const centerId = c.req.param("centerId");
    if (!UUID.test(centerId)) return fail(c, 404, "NOT_FOUND", "No Regional Center with that ID");
    const input = parseInvoiceEnter(await c.req.json().catch(() => ({})));
    const id = await inTenant(c, async (tx) => {
      const today = await agencyToday(tx);
      const month = monthOf(c, today);
      const [center] = await tx.select({ id: regionalCenters.id }).from(regionalCenters).where(eq(regionalCenters.id, centerId));
      if (!center) return null;
      const opens = monthStart(nextMonth(month));
      if (today < opens) throw new Invalid("A month can be entered once it has ended");
      if (input.enteredOn < opens || input.enteredOn > today) throw new Invalid(`Choose a date entered from ${shortDate(opens)} to today`);
      const [existing] = await tx
        .select({ id: invoices.id })
        .from(invoices)
        .where(and(eq(invoices.regionalCenterId, centerId), eq(invoices.month, monthStart(month))));
      if (existing) throw new Invalid("This month is already marked entered");
      const invoiceId = await enterInvoice(tx, centerId, month, input.enteredOn, c.var.userId);
      if (!invoiceId) throw new Invalid("There is nothing to bill for this month");
      await tx.insert(auditEvents).values(audit(c, "create", "invoice", invoiceId, null, { center: centerId, month }));
      return invoiceId;
    });
    return id ? c.json({ id }, 201) : fail(c, 404, "NOT_FOUND", "No Regional Center with that ID");
  });

  // POST /billing/:centerId/:month/payment: BILL-06. Records, or corrects, what the center paid.
  r.post("/billing/:centerId/:month/payment", async (c) => {
    const centerId = c.req.param("centerId");
    if (!UUID.test(centerId)) return fail(c, 404, "NOT_FOUND", "No Regional Center with that ID");
    const input = parsePayment(await c.req.json().catch(() => ({})));
    const ok = await inTenant(c, async (tx) => {
      const today = await agencyToday(tx);
      const month = monthOf(c, today);
      const [invoice] = await tx
        .select()
        .from(invoices)
        .where(and(eq(invoices.regionalCenterId, centerId), eq(invoices.month, monthStart(month))));
      if (!invoice) throw new Invalid("Mark the month entered before recording a payment");
      if (input.paidOn < invoice.enteredOn || input.paidOn > today) throw new Invalid(`Choose a date paid from ${shortDate(invoice.enteredOn)}, when it was entered, to today`);
      await tx.update(invoices).set({ paidCents: input.paidCents, paidOn: input.paidOn, paymentNote: input.note }).where(eq(invoices.id, invoice.id));
      await tx.insert(auditEvents).values(audit(c, "update", "invoice", invoice.id, null, { payment: true, corrected: invoice.paidCents !== null }));
      return true;
    });
    return ok ? c.json({ ok }) : fail(c, 404, "NOT_FOUND", "No invoice for that month");
  });

  return r;
}

/** NAV-06: visits held this month and last month, for the centers not entered yet. */
export async function billingHolds(tx: Tx): Promise<number> {
  const today = await agencyToday(tx);
  const month = today.slice(0, 7);
  const before = previousMonth(month);
  const centers = await tx.select().from(regionalCenters).where(eq(regionalCenters.active, true));
  const [now, then] = await Promise.all([invoicesFor(tx, month), invoicesFor(tx, before)]);
  // The same held visits the Billing page lists for the current month (GET /billing), so the two always agree.
  let n = 0;
  for (const c of centers) {
    n += (await centerMonth(tx, c, month, now.get(c.id) ?? null, false)).held.length;
    if (!then.has(c.id)) n += (await centerMonth(tx, c, before, null, true)).held.length;
  }
  return n;
}
