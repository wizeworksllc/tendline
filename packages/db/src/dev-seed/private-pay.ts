// Local development only: private-pay customers and invoices (BILL-07), in
// every state the screens show. Two facilities bill as customers of their
// own, plus a county office that buys staff training. Invoices are written the
// way the app writes them: lines go on a draft, then it is issued with the
// next number, then paid or voided. Lines describe the work, never a client.
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { customerRates, customers, facilities, facilitySessions, privateInvoiceEmails, privateInvoiceLines, privateInvoicePayments, privateInvoices, staff } from "../schema.ts";

type Service = "consulting" | "training";
type Unit = "hour" | "session";

const countyOffice = {
  name: "Kings County Adult Services",
  contactName: "Teresa Lara",
  email: "ap@kings-adult.example.test",
  phone: "(559) 555-0182",
  addressLine: "1400 W Lacey Blvd",
  city: "Hanford",
  state: "CA",
  zip: "93230",
  termsDays: 45,
};

/** Two the Customers list asks to finish: one with no invoice email, one with no rates. */
const unfinished = [
  { name: "Lindsay Community Services", contactName: "Ana Prado", email: null, phone: "(559) 555-0139", addressLine: "251 E Honolulu St", city: "Lindsay", state: "CA", zip: "93247" },
  { name: "Valley Bridge Center", contactName: null, email: "office@valley-bridge.example.test", phone: null, addressLine: null, city: "Fresno", state: "CA", zip: null },
];

/** A rate, by how many days ago it started (a negative number starts later). */
const RATES: { service: Service; unit: Unit; cents: number; from: number }[][] = [
  [
    { service: "consulting", unit: "hour", cents: 9500, from: 400 },
    { service: "training", unit: "session", cents: 35000, from: 400 },
    // A raise starting next month, so the customer page shows an upcoming rate.
    { service: "consulting", unit: "hour", cents: 10000, from: -20 },
  ],
  [
    { service: "consulting", unit: "hour", cents: 9000, from: 300 },
    { service: "training", unit: "hour", cents: 12000, from: 300 },
  ],
  [{ service: "training", unit: "session", cents: 42500, from: 200 }],
];

interface Line {
  daysAgo: number;
  service: Service;
  description: string;
  quantity: number;
}

const day = (daysAgo: number) => sql<string>`(current_date - ${daysAgo}::int)`;

export async function seedPrivatePay(tx: Tx): Promise<number> {
  const [had] = await tx.select({ id: customers.id }).from(customers).limit(1);
  if (had) return 0;
  const [biller] = await tx.select({ id: staff.id }).from(staff).where(sql`'billing' = any(${staff.roles}) and ${staff.active}`).limit(1);
  const places = await tx
    .select({ id: facilities.id, name: facilities.name, addressLine: facilities.addressLine, city: facilities.city, zip: facilities.zip, phone: facilities.phone })
    .from(facilities)
    .where(and(eq(facilities.active, true), isNull(facilities.customerId)))
    .orderBy(asc(facilities.name))
    .limit(2);
  const who = biller?.id ?? null;

  const made: { id: string; email: string | null; termsDays: number }[] = [];
  for (const [i, p] of places.entries()) {
    const handle = p.name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
    const [c] = await tx
      .insert(customers)
      .values({
        name: p.name,
        contactName: i === 0 ? "Marisol Delgado" : "Owen Brooks",
        email: `billing@${handle}.example.test`,
        phone: p.phone,
        addressLine: p.addressLine,
        city: p.city,
        state: "CA",
        zip: p.zip,
        termsDays: i === 0 ? 30 : 15,
        createdBy: who,
      })
      .returning({ id: customers.id, email: customers.email, termsDays: customers.termsDays });
    await tx.update(facilities).set({ customerId: c!.id }).where(eq(facilities.id, p.id));
    made.push(c!);
  }
  const [office] = await tx.insert(customers).values({ ...countyOffice, createdBy: who }).returning({ id: customers.id, email: customers.email, termsDays: customers.termsDays });
  made.push(office!);

  for (const [i, c] of made.entries()) {
    const rates = RATES[Math.min(i, RATES.length - 1)]!;
    await tx.insert(customerRates).values(rates.map((r) => ({ customerId: c.id, service: r.service, unit: r.unit, rateCents: r.cents, effectiveFrom: day(r.from), createdBy: who })));
  }

  const [noEmail] = await tx.insert(customers).values(unfinished.map((c) => ({ ...c, createdBy: who }))).returning({ id: customers.id });
  await tx.insert(customerRates).values({ customerId: noEmail!.id, service: "consulting", unit: "hour", rateCents: 9500, effectiveFrom: day(30), createdBy: who });

  /** The rate a line is billed at: the customer's newest started rate of its service. */
  const rateFor = (customer: number, service: Service) => {
    const list = RATES[Math.min(customer, RATES.length - 1)]!.filter((r) => r.service === service && r.from > 0);
    return list.sort((a, b) => a.from - b.from)[0] ?? { unit: "hour" as const, cents: 9500 };
  };
  let number = 1000;
  let invoicesMade = 0;

  const invoice = async (
    customer: number,
    memo: string,
    lines: Line[],
    next?: { issuedDaysAgo: number; emailed?: boolean; paid?: { daysAgo: number; short?: number; note: string }; voided?: string },
  ) => {
    const c = made[Math.min(customer, made.length - 1)]!;
    const [inv] = await tx
      .insert(privateInvoices)
      .values({ customerId: c.id, memo, createdBy: who, createdAt: sql`now() - make_interval(days => ${(next?.issuedDaysAgo ?? 2) + 1})` })
      .returning({ id: privateInvoices.id });
    let total = 0;
    for (const l of lines) {
      const rate = rateFor(customer, l.service);
      const quantity = rate.unit === "session" ? 1 : l.quantity;
      total += Math.round(quantity * rate.cents);
      await tx.insert(privateInvoiceLines).values({
        invoiceId: inv!.id,
        day: day(l.daysAgo),
        service: l.service,
        unit: rate.unit,
        description: l.description,
        quantity,
        rateCents: rate.cents,
        amountCents: sql`round(${quantity}::numeric * ${rate.cents})`,
      });
    }
    invoicesMade++;
    if (!next) return inv!.id;
    number++;
    await tx
      .update(privateInvoices)
      .set({
        status: "issued",
        number,
        issuedOn: day(next.issuedDaysAgo),
        dueOn: sql`current_date - ${next.issuedDaysAgo}::int + ${c.termsDays}::int`,
        issuedAt: sql`(current_date - ${next.issuedDaysAgo}::int + time '14:10')::timestamptz`,
        issuedBy: who,
        ...(next.emailed && c.email ? { emailedTo: c.email, emailedAt: sql`(current_date - ${next.issuedDaysAgo}::int + time '14:11')::timestamptz` } : {}),
      })
      .where(eq(privateInvoices.id, inv!.id));
    if (next.emailed && c.email) {
      await tx.insert(privateInvoiceEmails).values({ invoiceId: inv!.id, kind: "invoice", sentTo: c.email, sentBy: who, sentAt: sql`(current_date - ${next.issuedDaysAgo}::int + time '14:11')::timestamptz` });
    }
    // The database works out the invoice's total paid and its status from the payments (0172).
    if (next.paid) {
      await tx.insert(privateInvoicePayments).values({ invoiceId: inv!.id, amountCents: total - (next.paid.short ?? 0), paidOn: day(next.paid.daysAgo), note: next.paid.note, createdBy: who });
    }
    if (next.voided) {
      await tx.update(privateInvoices).set({ status: "void", voidedAt: sql`(current_date - ${next.issuedDaysAgo - 1}::int + time '09:20')::timestamptz`, voidReason: next.voided }).where(eq(privateInvoices.id, inv!.id));
    }
    return inv!.id;
  };

  // Oldest first, so the numbers run in the order they were issued.
  await invoice(0, "September consulting", [
    { daysAgo: 88, service: "consulting", description: "Consulting at the house: morning routine review", quantity: 2 },
    { daysAgo: 81, service: "consulting", description: "Consulting at the house: staff coaching", quantity: 1.5 },
  ], { issuedDaysAgo: 75, emailed: true, paid: { daysAgo: 52, note: "Check 4417" } });
  await invoice(2, "Fall staff training", [
    { daysAgo: 70, service: "training", description: "Staff training: De-escalation basics", quantity: 1 },
    { daysAgo: 63, service: "training", description: "Staff training: Crisis prevention refresher", quantity: 1 },
  ], { issuedDaysAgo: 60, emailed: true, paid: { daysAgo: 21, short: 15000, note: "ACH payment, $150.00 short. Asked their office for the rest." } });
  await invoice(1, "October consulting", [
    { daysAgo: 55, service: "consulting", description: "Consulting at the residence: behavior data review", quantity: 2 },
  ], { issuedDaysAgo: 48, voided: "Sent to the wrong customer. Billed again on the next invoice." });
  await invoice(1, "October consulting and training", [
    { daysAgo: 55, service: "consulting", description: "Consulting at the residence: behavior data review", quantity: 2 },
    { daysAgo: 50, service: "training", description: "Staff training: Data sheets and ABC notes", quantity: 2 },
  ], { issuedDaysAgo: 46, emailed: true });
  await invoice(0, "November consulting", [
    { daysAgo: 33, service: "consulting", description: "Consulting at the house: new resident transition", quantity: 2.5 },
    { daysAgo: 26, service: "training", description: "Staff training: Reinforcement schedules", quantity: 1 },
    { daysAgo: 19, service: "consulting", description: "Consulting at the house: follow-up visit", quantity: 1.25 },
  ], { issuedDaysAgo: 12, emailed: true });

  // A draft being put together: one typed line, and a done facility session billed onto it the app's way.
  const draft = await invoice(0, "December consulting", [{ daysAgo: 4, service: "consulting", description: "Consulting by phone: schedule changes over the holidays", quantity: 0.75 }]);
  const [session] = await tx
    .select({ id: facilitySessions.id, service: facilitySessions.service, topic: facilitySessions.topic, facility: facilities.name, day: sql<string>`${facilitySessions.checkInAt}::date::text`, minutes: sql<number>`extract(epoch from (${facilitySessions.checkOutAt} - ${facilitySessions.checkInAt})) / 60` })
    .from(facilitySessions)
    .innerJoin(facilities, eq(facilities.id, facilitySessions.facilityId))
    .where(and(eq(facilities.customerId, made[0]!.id), eq(facilitySessions.status, "done"), isNull(facilitySessions.invoiceLineId)))
    .orderBy(asc(facilitySessions.checkInAt))
    .limit(1);
  if (session) {
    const rate = rateFor(0, session.service);
    const quantity = rate.unit === "hour" ? Math.max(0.01, Math.round((Number(session.minutes) / 60) * 100) / 100) : 1;
    const what = session.service === "training" ? "Training" : "Consulting";
    const [line] = await tx
      .insert(privateInvoiceLines)
      .values({
        invoiceId: draft,
        day: session.day,
        service: session.service,
        unit: rate.unit,
        description: `${what} at ${session.facility}${session.topic ? `: ${session.topic}` : ""}`.slice(0, 300),
        quantity,
        rateCents: rate.cents,
        amountCents: sql`round(${quantity}::numeric * ${rate.cents})`,
      })
      .returning({ id: privateInvoiceLines.id });
    await tx.update(facilitySessions).set({ invoiceLineId: line!.id }).where(inArray(facilitySessions.id, [session.id]));
  }
  return made.length + unfinished.length + invoicesMade;
}
