// Loads a Regional Center's month for the worksheet rules in @tendline/domain,
// and keeps an entered worksheet as an invoice (BILL-01, BILL-02, BILL-05).
// The API and the development seed both use it, so they build the same thing.
// Runs inside withTenant: the session time zone is the agency's, so a "day" is
// the agency's local day.
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { buildWorksheet, monthStart, nextMonth, type BillAuthorization, type HeldVisit, type WorksheetLine } from "@tendline/domain";
import type { Tx } from "./client.ts";
import { authorizations, invoiceLines, invoices, vendorServiceRates, vendorServices, visits } from "./schema.ts";

/** The local day and clock a visit happened: its check-in, or its booked start. */
const served = sql`coalesce(${visits.checkInAt}, ${visits.scheduledStart})`;
const localStamp = (col: ReturnType<typeof sql>) => sql<string>`to_char(${col}, 'YYYY-MM-DD"T"HH24:MI')`;
const midnight = (day: string) => sql`(${day}::date)::timestamp::timestamptz`;
/** D-177: how the authorization's Regional Center writes its units, for each month or for all the dates. */
const PERIOD = sql`(select r.units_period from app.vendor_services s join app.regional_centers r on r.id = s.regional_center_id
  where s.id = ${authorizations}.${sql.identifier("vendor_service_id")})`;

/** One center's month, built from the visits not billed yet. */
export async function worksheetFor(tx: Tx, centerId: string, month: string): Promise<{ lines: WorksheetLine[]; held: HeldVisit[] }> {
  const from = monthStart(month);
  const to = monthStart(nextMonth(month));
  const rows = await tx
    .select({
      id: visits.id,
      clientId: visits.clientId,
      authorizationId: visits.authorizationId,
      start: localStamp(served),
      end: localStamp(sql`coalesce(${visits.checkOutAt}, ${visits.scheduledEnd})`),
      units: visits.units,
      status: visits.status,
    })
    .from(visits)
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(
      and(
        eq(vendorServices.regionalCenterId, centerId),
        isNull(visits.invoiceLineId),
        sql`${served} >= ${midnight(from)} and ${served} < ${midnight(to)}`,
      ),
    );
  if (!rows.length) return { lines: [], held: [] };

  const authIds = [...new Set(rows.map((r) => r.authorizationId))];
  const auths = await tx
    .select({
      id: authorizations.id,
      vendorServiceId: authorizations.vendorServiceId,
      startDate: authorizations.startDate,
      endDate: authorizations.endDate,
      unitsAuthorized: authorizations.unitsAuthorized,
      // What counts against the limit first. D-177: units written for each month are this month's, so only visits of
      // this month already invoiced, on any version of it. Units for all the dates: approved units before this month.
      // The outer id is written in full: in a one-table select Drizzle writes a bare "id", which inside these
      // sub-queries is the visit's own id.
      unitsBefore: sql<number>`(case when ${PERIOD} = 'month' then (
          with recursive chain as (
            select x.id, x.supersedes_id from app.authorizations x where x.id = ${authorizations}.${sql.identifier("id")}
            union all select p.id, p.supersedes_id from chain c join app.authorizations p on p.id = c.supersedes_id)
          select coalesce(sum(v.units), 0) from app.visits v join chain c on c.id = v.authorization_id
          where v.invoice_line_id is not null
            and coalesce(v.check_in_at, v.scheduled_start) >= ${midnight(from)} and coalesce(v.check_in_at, v.scheduled_start) < ${midnight(to)})
        else (select coalesce(sum(v.units), 0) from app.visits v
          where v.authorization_id = ${authorizations}.${sql.identifier("id")} and v.status = 'approved'
            and coalesce(v.check_in_at, v.scheduled_start) < ${midnight(from)}) end)::float8`,
    })
    .from(authorizations)
    .where(inArray(authorizations.id, authIds));
  const rates = await tx
    .select({ vendorServiceId: vendorServiceRates.vendorServiceId, rateCents: vendorServiceRates.rateCents, effectiveFrom: vendorServiceRates.effectiveFrom })
    .from(vendorServiceRates)
    .where(inArray(vendorServiceRates.vendorServiceId, [...new Set(auths.map((a) => a.vendorServiceId))]));

  return buildWorksheet(
    rows.map((r) => ({ ...r, day: r.start.slice(0, 10), start: r.start.slice(11), end: r.end.slice(0, 10) === r.start.slice(0, 10) ? r.end.slice(11) : "24:00" })),
    auths.map((a): BillAuthorization => ({ ...a, unitsBefore: Number(a.unitsBefore) })),
    rates,
  );
}

/**
 * BILL-05: keeps the worksheet as entered in eBilling and locks its visits.
 * Returns the invoice id, or null when there is nothing to bill.
 */
export async function enterInvoice(tx: Tx, centerId: string, month: string, enteredOn: string, enteredBy: string | null): Promise<string | null> {
  const { lines } = await worksheetFor(tx, centerId, month);
  if (!lines.length) return null;
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const [invoice] = await tx
    .insert(invoices)
    .values({
      regionalCenterId: centerId,
      month: monthStart(month),
      lines: lines.length,
      units: round2(lines.reduce((s, l) => s + l.units, 0)),
      amountCents: lines.reduce((s, l) => s + l.amountCents, 0),
      enteredOn,
      enteredBy,
    })
    .returning({ id: invoices.id });
  for (const l of lines) {
    const [row] = await tx
      .insert(invoiceLines)
      .values({ invoiceId: invoice!.id, clientId: l.clientId, authorizationId: l.authorizationId, days: l.days, units: l.units, rateCents: l.rateCents, amountCents: l.amountCents })
      .returning({ id: invoiceLines.id });
    await tx.update(visits).set({ invoiceLineId: row!.id }).where(inArray(visits.id, l.visitIds));
  }
  return invoice!.id;
}
