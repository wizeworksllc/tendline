// Local development only: two months back is entered in eBilling and mostly
// paid; last month is entered for the first center only, so the billing page
// shows every state. Built with the same code the API uses (../billing.ts).
import { and, asc, eq, lt, sql } from "drizzle-orm";
import { monthStart, previousMonth } from "@tendline/domain";
import type { Tx } from "../client.ts";
import { enterInvoice } from "../billing.ts";
import { authorizations, clients, invoices, regionalCenters, staff, visits } from "../schema.ts";
import { servicesPerformed } from "./log-words.ts";

/** The nth working day (Monday to Friday) of a month: "2026-11" → "2026-11-06". */
function workingDay(month: string, n: number): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  let left = n;
  for (;;) {
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6 && --left === 0) return d.toISOString().slice(0, 10);
    d.setUTCDate(d.getUTCDate() + 1);
  }
}

export async function seedBilling(tx: Tx): Promise<number> {
  if ((await tx.select({ id: invoices.id }).from(invoices).limit(1)).length) return 0;
  const [t] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  const today = t!.today;
  const thisMonth = today.slice(0, 7);
  const last = previousMonth(thisMonth);
  const twoBack = previousMonth(last);
  const centers = await tx.select().from(regionalCenters).where(eq(regionalCenters.active, true)).orderBy(asc(regionalCenters.name));
  const [biller] = await tx.select({ id: staff.id }).from(staff).where(sql`'billing' = any(${staff.roles})`).limit(1);
  let made = 0;

  // A common slip: a visit booked on the client's old authorization after it ended. It is held (BILL-03).
  const [old] = await tx
    .select({ id: authorizations.id, clientId: authorizations.clientId })
    .from(authorizations)
    .innerJoin(clients, eq(clients.id, authorizations.clientId))
    .where(and(eq(authorizations.status, "ended"), eq(clients.status, "active"), lt(authorizations.endDate, monthStart(twoBack))))
    .orderBy(asc(authorizations.number))
    .limit(1);
  const day = workingDay(last, 3);
  const at = (clock: string) => sql`(${day}::date + ${clock}::time)::timestamp::timestamptz`;
  // Someone with nothing else booked then, when there is anyone.
  const [consultant] = await tx
    .select({ id: staff.id })
    .from(staff)
    .where(sql`'consultant' = any(${staff.roles}) and ${staff.active}`)
    .orderBy(sql`exists (select 1 from app.visits v where v.staff_id = ${staff.id} and v.status <> 'cancelled' and v.scheduled_start < ${at("11:30")} and v.scheduled_end > ${at("10:00")})`, asc(staff.name))
    .limit(1);
  if (old && consultant) {
    await tx.insert(visits).values({
      clientId: old.clientId,
      staffId: consultant.id,
      authorizationId: old.id,
      scheduledStart: at("10:00"),
      scheduledEnd: at("11:30"),
      checkInAt: at("10:02"),
      checkOutAt: at("11:31"),
      checkInMethod: "qr",
      verification: "verified",
      units: 6,
      status: "approved",
      serviceLogPlace: "on_site",
      servicesPerformed: servicesPerformed(0),
    });
  }

  for (const [i, center] of centers.entries()) {
    // Two months back: entered on the fourth working day of the next month.
    const enteredOn = workingDay(last, 4 + (i % 2));
    if (enteredOn <= today) {
      const id = await enterInvoice(tx, center.id, twoBack, enteredOn, biller?.id ?? null);
      if (id) {
        made++;
        // Paid about three weeks later, all but one in full.
        const paidOn = workingDay(last, 18 + i);
        if (i < centers.length - 1 && paidOn <= today) {
          const [inv] = await tx.select({ amount: invoices.amountCents }).from(invoices).where(eq(invoices.id, id));
          const short = i === 1 ? Math.round(inv!.amount * 0.04) : 0;
          await tx
            .update(invoices)
            .set({ paidCents: inv!.amount - short, paidOn, paymentNote: short ? "Remittance held back one line for a UCI check" : null })
            .where(eq(invoices.id, id));
        }
      }
    }
    // Last month: only the first center is in so far.
    const lastEntered = workingDay(thisMonth, 4);
    if (i === 0 && lastEntered <= today) {
      if (await enterInvoice(tx, center.id, last, lastEntered, biller?.id ?? null)) made++;
    }
  }
  return made;
}
