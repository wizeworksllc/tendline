// Private-pay invoices (BILL-07). Facility consulting and training are billed to
// the facility or agency directly, at that customer's own rates. An invoice is
// a draft until it is issued: then it is numbered, its lines lock, and it can be
// emailed as a PDF, paid or voided. Lines describe the work and never name a
// client; the email body carries only the number, amount and due date.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { agencySettings, auditEvents, customerRates, customers, privateInvoiceLines, privateInvoices, staff, withTenant, type Db, type Tx } from "@tendline/db";
import { invoicePdf, type AgencyArt } from "@tendline/documents";
import type { EmailAdapter } from "@tendline/adapter-email";
import { invoice, sendMail, type MailBrand } from "@tendline/mail";
import {
  PRIVATE_INVOICE_VIEWS,
  type CustomerDetail,
  type CustomerList,
  type CustomerOption,
  type CustomerRateOut,
  type PrivateInvoiceDetail,
  type PrivateInvoiceSummary,
  type PrivateInvoiceView,
  type PrivatePayOverview,
} from "@tendline/contracts";
import { terms } from "@tendline/i18n";
import { audit, changedFields } from "./audit.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { dayOf } from "./time.ts";
import { billSessions, sessionsToBill } from "./facility-sessions.ts";
import {
  Invalid,
  parseCustomer,
  parseCustomerRate,
  parsePayment,
  parsePrivateInvoice,
  parsePrivateInvoiceIssue,
  parsePrivateInvoiceLine,
  parsePrivateInvoiceVoid,
} from "./parse.ts";

/** Numbers start here, so the first invoice is 1001. */
const FIRST_NUMBER = 1000;
const en = terms("en");

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dollars = (cents: number) => money.format(cents / 100);
const longDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const quantityText = (q: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(q);
const unitWord = (unit: "hour" | "session", q: number) => `${en.payUnit[unit]}${q === 1 ? "" : "s"}`;

type Customer = typeof customers.$inferSelect;
type Rate = typeof customerRates.$inferSelect;
type Invoice = typeof privateInvoices.$inferSelect;

export interface PrivatePayOptions {
  email: EmailAdapter;
  /** The name the agency goes by, for the PDF. */
  agencyName: (c: Context<Env>) => Promise<string>;
  /** How the agency's email looks (PLAT-10). */
  mailBrand: (c: Context<Env>) => Promise<MailBrand>;
  /** WEB-08: the agency's logo, icon and wordmark for the PDF. */
  art: (c: Context, tx: Tx) => Promise<AgencyArt>;
}

/** The agency's today (D-26): invoice dates are on the agency's calendar. */
async function localToday(tx: Tx): Promise<string> {
  const [t] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  return t!.today;
}

/** Each rate, marked current when it is the newest started rate of its service. */
function ratesOut(rates: Rate[], today: string): CustomerRateOut[] {
  const current = new Map<string, Rate>();
  for (const r of rates) {
    const best = current.get(r.service);
    if (r.effectiveFrom <= today && (!best || r.effectiveFrom > best.effectiveFrom)) current.set(r.service, r);
  }
  return [...rates]
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || a.service.localeCompare(b.service))
    .map((r) => ({
      id: r.id,
      service: r.service,
      unit: r.unit,
      rateCents: r.rateCents,
      effectiveFrom: r.effectiveFrom,
      current: current.get(r.service)?.id === r.id,
      upcoming: r.effectiveFrom > today,
    }));
}

const optionOf = (c: Customer): CustomerOption => ({ id: c.id, name: c.name, email: c.email, termsDays: c.termsDays });

const amountOf = sql<number>`coalesce((select sum(l.amount_cents) from app.private_invoice_lines l where l.invoice_id = ${privateInvoices.id}), 0)`.mapWith(Number);
const lineCountOf = sql<number>`(select count(*) from app.private_invoice_lines l where l.invoice_id = ${privateInvoices.id})`.mapWith(Number);

function invoiceQuery(tx: Tx) {
  return tx
    .select({
      i: privateInvoices,
      customerName: customers.name,
      amountCents: amountOf,
      lineCount: lineCountOf,
      emailedOn: dayOf(privateInvoices.emailedAt),
      voidedOn: dayOf(privateInvoices.voidedAt),
    })
    .from(privateInvoices)
    .innerJoin(customers, eq(customers.id, privateInvoices.customerId));
}
type InvoiceRow = Awaited<ReturnType<ReturnType<typeof invoiceQuery>["execute"]>>[number];

function summaryOut(r: InvoiceRow, today: string): PrivateInvoiceSummary {
  const i = r.i;
  // A payment short of the amount leaves the rest owed: the invoice stays open until it is paid in full.
  const owedCents = i.status === "issued" ? r.amountCents : i.status === "paid" ? Math.max(0, r.amountCents - (i.paidCents ?? 0)) : 0;
  return {
    id: i.id,
    number: i.number,
    status: i.status,
    customer: { id: i.customerId, name: r.customerName },
    memo: i.memo,
    issuedOn: i.issuedOn,
    dueOn: i.dueOn,
    amountCents: r.amountCents,
    paidCents: i.paidCents,
    paidOn: i.paidOn,
    emailedTo: i.emailedTo,
    emailedOn: r.emailedOn,
    owedCents,
    overdue: owedCents > 0 && i.dueOn !== null && i.dueOn < today,
    lineCount: r.lineCount,
  };
}

/** Still owed on issued and part-paid invoices, and the part past due. */
function balances(rows: PrivateInvoiceSummary[]): { openCents: number; overdueCents: number } {
  return {
    openCents: rows.reduce((s, r) => s + r.owedCents, 0),
    overdueCents: rows.filter((r) => r.overdue).reduce((s, r) => s + r.owedCents, 0),
  };
}

/** Open holds drafts and anything still owed; Paid holds invoices paid in full. */
const inView = (view: PrivateInvoiceView) => (r: PrivateInvoiceSummary) =>
  view === "open" ? r.status === "draft" || r.owedCents > 0 : view === "paid" ? r.status === "paid" && r.owedCents === 0 : r.status === view;

/** Drafts first, then what is due soonest; paid and void newest first. */
function ordered(rows: PrivateInvoiceSummary[]): PrivateInvoiceSummary[] {
  const key = (r: PrivateInvoiceSummary) =>
    r.status === "draft" ? `0` : r.owedCents > 0 ? `1${r.dueOn}` : `2${String(99999999 - Number((r.paidOn ?? r.issuedOn ?? "").replaceAll("-", "")))}`;
  return [...rows].sort((a, b) => key(a).localeCompare(key(b)) || (b.number ?? 0) - (a.number ?? 0));
}

async function detailOf(tx: Tx, id: string): Promise<PrivateInvoiceDetail | null> {
  const [row] = await invoiceQuery(tx).where(eq(privateInvoices.id, id));
  if (!row) return null;
  const today = await localToday(tx);
  const [customer] = await tx.select().from(customers).where(eq(customers.id, row.i.customerId));
  const rates = await tx.select().from(customerRates).where(eq(customerRates.customerId, row.i.customerId));
  const lines = await tx.select().from(privateInvoiceLines).where(eq(privateInvoiceLines.invoiceId, id)).orderBy(asc(privateInvoiceLines.day), asc(privateInvoiceLines.createdAt));
  const [issuer] = row.i.issuedBy ? await tx.select({ name: staff.name }).from(staff).where(eq(staff.id, row.i.issuedBy)) : [];
  const c = customer!;
  return {
    ...summaryOut(row, today),
    customer: { ...optionOf(c), contactName: c.contactName, addressLine: c.addressLine, city: c.city, state: c.state, zip: c.zip },
    lines: lines.map((l) => ({ id: l.id, day: l.day, service: l.service, unit: l.unit, description: l.description, quantity: l.quantity, rateCents: l.rateCents, amountCents: l.amountCents })),
    rates: ratesOut(rates, today),
    sessions: row.i.status === "draft" ? await sessionsToBill(tx, row.i.customerId) : [],
    issuedBy: issuer?.name ?? null,
    paymentNote: row.i.paymentNote,
    voidedOn: row.voidedOn,
    voidReason: row.i.voidReason,
    today,
  };
}

/** The invoice as a PDF, from what is stored. */
async function pdfOf(d: PrivateInvoiceDetail, from: { name: string; phone: string | null; email: string | null; art: AgencyArt }): Promise<Uint8Array> {
  const c = d.customer;
  const cityLine = [c.city, [c.state, c.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null;
  return invoicePdf({
    agency: { name: from.name, phone: from.phone, email: from.email },
    art: from.art,
    number: d.number,
    issuedOn: d.issuedOn,
    dueOn: d.dueOn,
    memo: d.memo,
    billTo: { name: c.name, contactName: c.contactName, addressLine: c.addressLine, cityLine, email: c.email },
    lines: d.lines.map((l) => ({
      day: l.day,
      description: l.description,
      quantity: `${quantityText(l.quantity)} ${unitWord(l.unit, l.quantity)}`,
      rate: `${dollars(l.rateCents)} / ${en.payUnit[l.unit]}`,
      amountCents: l.amountCents,
    })),
    totalCents: d.amountCents,
    paidCents: d.paidCents,
    paidOn: d.paidOn,
    void: d.status === "void",
    termsDays: d.customer.termsDays,
  });
}

const fileName = (d: PrivateInvoiceDetail) => (d.number === null ? "invoice-draft.pdf" : `invoice-${d.number}.pdf`);

export function privatePayRoutes(db: Db, opts: PrivatePayOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const noInvoice = (c: Context<Env>) => fail(c, 404, "NOT_FOUND", "No invoice with that ID");
  const noCustomer = (c: Context<Env>) => fail(c, 404, "NOT_FOUND", "No customer with that ID");

  /** The draft, locked for this change; refuses one that is issued. Null when there is none. */
  async function draft(tx: Tx, id: string): Promise<Invoice | null> {
    const [i] = await tx.select().from(privateInvoices).where(eq(privateInvoices.id, id)).for("update");
    if (!i) return null;
    if (i.status !== "draft") throw new Invalid("This invoice is issued, so its lines can't change. Void it and make a new one.");
    return i;
  }

  /** Who the PDF and the email are from. */
  async function agencyOf(c: Context<Env>, tx: Tx) {
    const [s] = await tx.select({ legalName: agencySettings.legalName, mainPhone: agencySettings.mainPhone }).from(agencySettings);
    const [me] = c.var.userId ? await tx.select({ email: staff.email }).from(staff).where(eq(staff.id, c.var.userId)) : [];
    return { name: s?.legalName ?? (await opts.agencyName(c)), phone: s?.mainPhone ?? null, email: me?.email ?? null, art: await opts.art(c, tx) };
  }

  /** Sends the PDF to the customer's invoice email and records it. Returns why it failed, or null. */
  async function emailInvoice(c: Context<Env>, id: string): Promise<string | null> {
    const prepared = await inTenant(c, async (tx) => {
      const d = await detailOf(tx, id);
      if (!d) return null;
      if (d.status === "draft" || d.status === "void") throw new Invalid("Only an issued invoice can be emailed");
      if (!d.customer.email) throw new Invalid(`${d.customer.name} has no invoice email. Add one to the customer first.`);
      return { d, agency: await agencyOf(c, tx) };
    });
    if (!prepared) return "No invoice with that ID";
    const { d, agency } = prepared;
    const balance = d.amountCents - (d.paidCents ?? 0);
    // From the agency's legal name, as on the PDF; a reply reaches the staff member who sent it.
    const brand = { ...(await opts.mailBrand(c)), name: agency.name, phone: agency.phone };
    const sent = await sendMail(
      opts.email,
      invoice,
      { number: String(d.number), amountCents: d.amountCents, dueOn: d.paidCents === null ? d.dueOn : null, balanceCents: d.paidCents === null ? null : Math.max(0, balance), phone: agency.phone },
      { to: d.customer.email!, brand, replyTo: agency.email ?? undefined, attachments: [{ filename: fileName(d), contentType: "application/pdf", content: await pdfOf(d, agency) }] },
    );
    if (!sent) return "The email could not be sent. Try again, or download the PDF and send it yourself.";
    await inTenant(c, async (tx) => {
      await tx.update(privateInvoices).set({ emailedTo: d.customer.email, emailedAt: new Date() }).where(eq(privateInvoices.id, id));
      await tx.insert(auditEvents).values(audit(c, "export", "private_invoice", id, null, { format: "email" }));
    });
    return null;
  }

  // GET /private-pay?view=open|paid|void: BILL-07. Every invoice in the view, with balances and the customers to bill.
  r.get("/private-pay", async (c) => {
    const asked = c.req.query("view") as PrivateInvoiceView | undefined;
    const view: PrivateInvoiceView = asked && PRIVATE_INVOICE_VIEWS.includes(asked) ? asked : "open";
    const body = await inTenant(c, async (tx): Promise<PrivatePayOverview> => {
      const today = await localToday(tx);
      const all = (await invoiceQuery(tx)).map((row) => summaryOut(row, today));
      const active = await tx.select().from(customers).where(eq(customers.active, true)).orderBy(asc(customers.name));
      const counts = Object.fromEntries(PRIVATE_INVOICE_VIEWS.map((v) => [v, all.filter(inView(v)).length])) as Record<PrivateInvoiceView, number>;
      const invoices = ordered(all.filter(inView(view)));
      await tx.insert(auditEvents).values(audit(c, "view", "private_invoice", null, null, { list: view, count: invoices.length }));
      return { view, invoices, counts, ...balances(all), drafts: all.filter((i) => i.status === "draft").length, customers: active.map(optionOf), today };
    });
    return c.json(body);
  });

  // GET /private-pay/customers: every customer with today's rates and what they owe.
  r.get("/private-pay/customers", async (c) => {
    const body = await inTenant(c, async (tx): Promise<CustomerList> => {
      const today = await localToday(tx);
      const list = await tx.select().from(customers).orderBy(desc(customers.active), asc(customers.name));
      const rates = await tx.select().from(customerRates);
      const invoices = (await invoiceQuery(tx)).map((row) => summaryOut(row, today));
      await tx.insert(auditEvents).values(audit(c, "view", "customer", null, null, { list: "customers", count: list.length }));
      return {
        customers: list.map((cu) => ({
          ...optionOf(cu),
          contactName: cu.contactName,
          city: cu.city,
          active: cu.active,
          rates: ratesOut(rates.filter((x) => x.customerId === cu.id), today).filter((x) => x.current),
          ...balances(invoices.filter((i) => i.customer.id === cu.id)),
        })),
        today,
      };
    });
    return c.json(body);
  });

  r.post("/private-pay/customers", async (c) => {
    const input = parseCustomer(await c.req.json().catch(() => null), true);
    try {
      const id = await inTenant(c, async (tx) => {
        const [made] = await tx.insert(customers).values({ ...input, name: input.name!, createdBy: c.var.userId }).returning({ id: customers.id });
        await tx.insert(auditEvents).values(audit(c, "create", "customer", made!.id, null, { fields: Object.keys(input) }));
        return made!.id;
      });
      return c.json({ id }, 201);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", "There is already a customer with that name");
      throw e;
    }
  });

  r.get("/private-pay/customers/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noCustomer(c);
    const body = await inTenant(c, async (tx): Promise<CustomerDetail | null> => {
      const [cu] = await tx.select().from(customers).where(eq(customers.id, id));
      if (!cu) return null;
      const today = await localToday(tx);
      const rates = ratesOut(await tx.select().from(customerRates).where(eq(customerRates.customerId, id)), today);
      const invoices = ordered((await invoiceQuery(tx).where(eq(privateInvoices.customerId, id))).map((row) => summaryOut(row, today)));
      await tx.insert(auditEvents).values(audit(c, "view", "customer", id, null, {}));
      return {
        ...optionOf(cu),
        contactName: cu.contactName,
        city: cu.city,
        active: cu.active,
        phone: cu.phone,
        addressLine: cu.addressLine,
        state: cu.state,
        zip: cu.zip,
        rates: rates.filter((x) => x.current),
        allRates: rates,
        invoices,
        ...balances(invoices),
        today,
      };
    });
    return body ? c.json(body) : noCustomer(c);
  });

  r.patch("/private-pay/customers/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noCustomer(c);
    const input = parseCustomer(await c.req.json().catch(() => null), false);
    if (!Object.keys(input).length) return fail(c, 400, "VALIDATION", "Nothing to change");
    try {
      const ok = await inTenant(c, async (tx) => {
        const [was] = await tx.select().from(customers).where(eq(customers.id, id));
        if (!was) return false;
        await tx.update(customers).set(input).where(eq(customers.id, id));
        await tx.insert(auditEvents).values(audit(c, "update", "customer", id, null, { fields: changedFields(was, input) }));
        return true;
      });
      return ok ? c.json({ ok }) : noCustomer(c);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", "There is already a customer with that name");
      throw e;
    }
  });

  // POST /private-pay/customers/:id/rates: the first rate for a service can start any day; a change starts after today.
  r.post("/private-pay/customers/:id/rates", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noCustomer(c);
    const input = parseCustomerRate(await c.req.json().catch(() => null));
    try {
      const ok = await inTenant(c, async (tx) => {
        const [cu] = await tx.select({ id: customers.id }).from(customers).where(eq(customers.id, id));
        if (!cu) return false;
        const today = await localToday(tx);
        const [earlier] = await tx.select({ id: customerRates.id }).from(customerRates).where(and(eq(customerRates.customerId, id), eq(customerRates.service, input.service)));
        if (earlier && input.effectiveFrom <= today) throw new Invalid("A new rate starts after today, so invoices already made keep their rate");
        const [made] = await tx.insert(customerRates).values({ ...input, customerId: id }).returning({ id: customerRates.id });
        await tx.insert(auditEvents).values(audit(c, "update", "customer", id, null, { rate: made!.id, service: input.service, rateCents: input.rateCents, effectiveFrom: input.effectiveFrom }));
        return true;
      });
      return ok ? c.json({ ok }, 201) : noCustomer(c);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", "That service already has a rate starting that day");
      throw e;
    }
  });

  r.delete("/private-pay/customers/:id/rates/:rateId", async (c) => {
    const { id, rateId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(rateId)) return fail(c, 404, "NOT_FOUND", "No rate with that ID");
    const ok = await inTenant(c, async (tx) => {
      const [rate] = await tx.select().from(customerRates).where(and(eq(customerRates.id, rateId), eq(customerRates.customerId, id)));
      if (!rate) return false;
      if (rate.effectiveFrom <= (await localToday(tx))) throw new Invalid("A rate that has started stays, because invoices may use it. Add a new rate instead.");
      await tx.delete(customerRates).where(eq(customerRates.id, rateId));
      await tx.insert(auditEvents).values(audit(c, "update", "customer", id, null, { rateRemoved: rateId }));
      return true;
    });
    return ok ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", "No rate with that ID");
  });

  // POST /private-pay/invoices: a new draft for an active customer.
  r.post("/private-pay/invoices", async (c) => {
    const input = parsePrivateInvoice(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [cu] = await tx.select().from(customers).where(eq(customers.id, input.customerId));
      if (!cu) throw new Invalid("Choose a customer");
      if (!cu.active) throw new Invalid(`${cu.name} is inactive. Make the customer active to bill them.`);
      const [made] = await tx
        .insert(privateInvoices)
        .values({ customerId: cu.id, memo: input.memo, createdBy: c.var.userId })
        .returning({ id: privateInvoices.id });
      await tx.insert(auditEvents).values(audit(c, "create", "private_invoice", made!.id, null, { customer: cu.id }));
      return detailOf(tx, made!.id);
    });
    return c.json(body, 201);
  });

  r.get("/private-pay/invoices/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const body = await inTenant(c, async (tx) => {
      const d = await detailOf(tx, id);
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "private_invoice", id, null, {}));
      return d;
    });
    return body ? c.json(body) : noInvoice(c);
  });

  // PATCH /private-pay/invoices/:id: what a draft is for.
  r.patch("/private-pay/invoices/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const { memo } = parsePrivateInvoice({ customerId: "00000000-0000-4000-8000-000000000000", ...((await c.req.json().catch(() => ({}))) as object) });
    const ok = await inTenant(c, async (tx) => {
      if (!(await draft(tx, id))) return false;
      await tx.update(privateInvoices).set({ memo }).where(eq(privateInvoices.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "private_invoice", id, null, { fields: ["memo"] }));
      return true;
    });
    return ok ? c.json({ ok }) : noInvoice(c);
  });

  // DELETE /private-pay/invoices/:id: a draft made by mistake. An issued invoice is voided instead.
  r.delete("/private-pay/invoices/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const ok = await inTenant(c, async (tx) => {
      if (!(await draft(tx, id))) return false;
      await tx.delete(privateInvoices).where(eq(privateInvoices.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "private_invoice", id, null, { status: "deleted" }));
      return true;
    });
    return ok ? c.body(null, 204) : noInvoice(c);
  });

  // POST /private-pay/invoices/:id/lines: a line of work, at the customer's rate on its day.
  r.post("/private-pay/invoices/:id/lines", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const input = parsePrivateInvoiceLine(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const inv = await draft(tx, id);
      if (!inv) return null;
      const [rate] = await tx
        .select()
        .from(customerRates)
        .where(and(eq(customerRates.customerId, inv.customerId), eq(customerRates.service, input.service), sql`${customerRates.effectiveFrom} <= ${input.day}::date`))
        .orderBy(desc(customerRates.effectiveFrom))
        .limit(1);
      if (!rate) throw new Invalid(`This customer has no ${en.service[input.service].toLowerCase()} rate on ${longDay(input.day)}. Add the rate to the customer first.`);
      await tx.insert(privateInvoiceLines).values({
        invoiceId: id,
        day: input.day,
        service: input.service,
        unit: rate.unit,
        description: input.description,
        quantity: input.quantity,
        rateCents: rate.rateCents,
        amountCents: sql`round(${input.quantity}::numeric * ${rate.rateCents})`,
      });
      await tx.insert(auditEvents).values(audit(c, "update", "private_invoice", id, null, { lineAdded: input.service }));
      return detailOf(tx, id);
    });
    return body ? c.json(body, 201) : noInvoice(c);
  });

  // POST /private-pay/invoices/:id/sessions { ids }: VISIT-10, one line per done facility session, by its hours.
  r.post("/private-pay/invoices/:id/sessions", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const raw = (await c.req.json().catch(() => null)) as { ids?: unknown } | null;
    const given: unknown[] = Array.isArray(raw?.ids) ? raw.ids : [];
    const ids = given.filter((x): x is string => typeof x === "string" && UUID.test(x));
    if (ids.length === 0 || ids.length !== given.length || ids.length > 100) return fail(c, 400, "VALIDATION", "Choose at least one session to bill");
    const body = await inTenant(c, async (tx) => {
      const inv = await draft(tx, id);
      if (!inv) return null;
      const count = await billSessions(tx, inv, [...new Set(ids)], async (service, day) => {
        const [rate] = await tx
          .select()
          .from(customerRates)
          .where(and(eq(customerRates.customerId, inv.customerId), eq(customerRates.service, service), sql`${customerRates.effectiveFrom} <= ${day}::date`))
          .orderBy(desc(customerRates.effectiveFrom))
          .limit(1);
        if (!rate) throw new Invalid(`This customer has no ${en.service[service].toLowerCase()} rate on ${longDay(day)}. Add the rate to the customer first.`);
        return rate;
      });
      await tx.insert(auditEvents).values(audit(c, "update", "private_invoice", id, null, { sessionsBilled: count }));
      return detailOf(tx, id);
    });
    return body ? c.json(body, 201) : noInvoice(c);
  });

  r.delete("/private-pay/invoices/:id/lines/:lineId", async (c) => {
    const { id, lineId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(lineId)) return noInvoice(c);
    const ok = await inTenant(c, async (tx) => {
      if (!(await draft(tx, id))) return false;
      const gone = await tx.delete(privateInvoiceLines).where(and(eq(privateInvoiceLines.id, lineId), eq(privateInvoiceLines.invoiceId, id))).returning({ id: privateInvoiceLines.id });
      if (!gone.length) return false;
      await tx.insert(auditEvents).values(audit(c, "update", "private_invoice", id, null, { lineRemoved: lineId }));
      return true;
    });
    return ok ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", "No line with that ID");
  });

  // POST /private-pay/invoices/:id/issue: numbers the draft and locks it; emails it when asked.
  r.post("/private-pay/invoices/:id/issue", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const input = parsePrivateInvoiceIssue(await c.req.json().catch(() => null));
    const issued = await inTenant(c, async (tx) => {
      const inv = await draft(tx, id);
      if (!inv) return null;
      const today = await localToday(tx);
      if (input.issuedOn > today) throw new Invalid("The invoice date can't be after today");
      const [count] = await tx.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(privateInvoiceLines).where(eq(privateInvoiceLines.invoiceId, id));
      if (!count?.n) throw new Invalid("Add at least one line before issuing the invoice");
      const [cu] = await tx.select().from(customers).where(eq(customers.id, inv.customerId));
      if (input.email && !cu!.email) throw new Invalid(`${cu!.name} has no invoice email. Add one to the customer, or issue it without email.`);
      // One number at a time per agency, so two people issuing at once get different numbers.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${c.var.tenantId}::text || ':private_invoice_number'))`);
      const [next] = await tx.select({ n: sql<number>`coalesce(max(${privateInvoices.number}), ${FIRST_NUMBER}) + 1`.mapWith(Number) }).from(privateInvoices);
      await tx
        .update(privateInvoices)
        .set({
          status: "issued",
          number: next!.n,
          issuedOn: input.issuedOn,
          dueOn: sql`${input.issuedOn}::date + ${cu!.termsDays}::int`,
          issuedAt: new Date(),
          issuedBy: c.var.userId,
        })
        .where(eq(privateInvoices.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "private_invoice", id, null, { status: "issued", number: next!.n }));
      return next!.n;
    });
    if (issued === null) return noInvoice(c);
    const emailError = input.email ? await emailInvoice(c, id) : null;
    return c.json({ number: issued, emailError });
  });

  // POST /private-pay/invoices/:id/email: sends an issued invoice again, to the customer's invoice email.
  r.post("/private-pay/invoices/:id/email", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const error = await emailInvoice(c, id);
    return error ? fail(c, 400, "EMAIL", error) : c.json({ ok: true });
  });

  // GET /private-pay/invoices/:id/pdf: the invoice as a PDF. A draft prints as a draft.
  r.get("/private-pay/invoices/:id/pdf", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const made = await inTenant(c, async (tx) => {
      const d = await detailOf(tx, id);
      if (!d) return null;
      await tx.insert(auditEvents).values(audit(c, "export", "private_invoice", id, null, { format: "pdf" }));
      return { d, bytes: await pdfOf(d, await agencyOf(c, tx)) };
    });
    if (!made) return noInvoice(c);
    return c.body(made.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${fileName(made.d)}"`,
      "cache-control": "private, no-store",
    });
  });

  // POST /private-pay/invoices/:id/payment: records, or corrects, what the customer paid.
  r.post("/private-pay/invoices/:id/payment", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const input = parsePayment(await c.req.json().catch(() => ({})));
    const ok = await inTenant(c, async (tx) => {
      const [inv] = await tx.select().from(privateInvoices).where(eq(privateInvoices.id, id)).for("update");
      if (!inv) return false;
      if (inv.status === "draft") throw new Invalid("Issue the invoice before recording a payment");
      if (inv.status === "void") throw new Invalid("A void invoice takes no payment");
      if (input.paidOn < inv.issuedOn! || input.paidOn > (await localToday(tx))) throw new Invalid(`Choose a date paid from ${longDay(inv.issuedOn!)}, the invoice date, to today`);
      await tx.update(privateInvoices).set({ status: "paid", paidCents: input.paidCents, paidOn: input.paidOn, paymentNote: input.note }).where(eq(privateInvoices.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "private_invoice", id, null, { payment: true, corrected: inv.paidCents !== null }));
      return true;
    });
    return ok ? c.json({ ok }) : noInvoice(c);
  });

  // POST /private-pay/invoices/:id/void: an issued invoice sent in error. It keeps its number.
  r.post("/private-pay/invoices/:id/void", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return noInvoice(c);
    const input = parsePrivateInvoiceVoid(await c.req.json().catch(() => null));
    const ok = await inTenant(c, async (tx) => {
      const [inv] = await tx.select().from(privateInvoices).where(eq(privateInvoices.id, id)).for("update");
      if (!inv) return false;
      if (inv.status === "draft") throw new Invalid("A draft is deleted, not voided");
      if (inv.status === "paid") throw new Invalid("A paid invoice can't be voided");
      if (inv.status === "void") throw new Invalid("This invoice is already void");
      await tx.update(privateInvoices).set({ status: "void", voidedAt: new Date(), voidReason: input.reason }).where(eq(privateInvoices.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "private_invoice", id, null, { status: "void" }));
      return true;
    });
    return ok ? c.json({ ok }) : noInvoice(c);
  });

  return r;
}
