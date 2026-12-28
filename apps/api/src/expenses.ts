// EXP-03: money a consultant spent for a visit besides mileage, with an
// optional photo of the receipt. The visit's own consultant and the office add,
// change and remove them until they are paid, like the miles (D-164).
// The receipt is sent from here, never from a storage link, so every open is
// checked and logged. Expenses are paid with the visit in the payroll export.
import { randomUUID } from "node:crypto";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { and, asc, eq } from "drizzle-orm";
import { auditEvents, visitExpenses, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { EXPENSE_CATEGORIES, EXPENSE_MAX_CENTS, RECEIPT_MAX_BYTES, type ExpenseCategory, type VisitExpense } from "@tendline/contracts";
import { receiptKey, type StorageAdapter } from "@tendline/adapter-storage";
import { audit } from "./audit.ts";
import { sniff } from "./documents.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid } from "./parse.ts";
import { costsChanged, visitForCosts } from "./visit-costs.ts";
import { visitDetail } from "./visits.ts";

/** A visit's expenses, oldest first. */
export async function expensesOf(tx: Tx, visitId: string): Promise<VisitExpense[]> {
  const rows = await tx.select().from(visitExpenses).where(eq(visitExpenses.visitId, visitId)).orderBy(asc(visitExpenses.createdAt));
  return rows.map((e) => ({
    id: e.id,
    category: e.category,
    amountCents: e.amountCents,
    note: e.note,
    receipt: e.receiptType && e.receiptBytes ? { type: e.receiptType, bytes: e.receiptBytes } : null,
  }));
}

/** "12.50", "$12.50" or "12" as cents; null when it is not money. */
export function centsOf(v: unknown): number | null {
  const text = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim().replace(/^\$/, "").replace(/,/g, "") : "";
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) return null;
  return Math.round(Number(text) * 100);
}

const MB = Math.round(RECEIPT_MAX_BYTES / 1024 / 1024);

const isCategory = (v: unknown): v is ExpenseCategory => typeof v === "string" && (EXPENSE_CATEGORIES as readonly string[]).includes(v);

/** The form's fields, checked. `receipt`: a new photo or PDF, by its bytes. */
async function parseExpense(form: Record<string, unknown> | null) {
  if (!isCategory(form?.category)) throw new Invalid("Choose what the expense was for");
  const category = form.category;
  const amountCents = centsOf(form?.amount);
  if (amountCents === null || amountCents < 1) throw new Invalid("Enter the amount in dollars and cents, for example 12.50");
  if (amountCents > EXPENSE_MAX_CENTS) throw new Invalid("One expense can be at most $1,000. Ask the office about a larger one");
  const note = typeof form?.note === "string" && form.note.trim() ? form.note.trim() : null;
  if (note && note.length > 300) throw new Invalid("Keep the note to 300 characters or fewer");
  if (category === "other" && !note) throw new Invalid("Say what an Other expense was for");
  const file = form?.receipt instanceof File && form.receipt.size > 0 ? form.receipt : null;
  if (file && file.size > RECEIPT_MAX_BYTES) throw new Invalid(`The receipt must be ${MB} MB or smaller`);
  const bytes = file ? new Uint8Array(await file.arrayBuffer()) : null;
  const type = bytes ? sniff(bytes) : null;
  if (bytes && !type) throw new Invalid("The receipt is not a photo or a PDF. Take a photo of it, or choose a JPEG, PNG, HEIC or PDF.");
  return { category, amountCents, note, receipt: bytes && type ? { bytes, type } : null };
}

export function expenseRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  const small = bodyLimit({ maxSize: RECEIPT_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", `The receipt must be ${MB} MB or smaller`) });
  const CHECK_IN = "Check in before you add an expense";
  /** The file first: a row never points at a file that is not there. */
  async function keep(tenantId: string, visitId: string, receipt: { bytes: Uint8Array; type: string } | null) {
    if (!receipt) return null;
    const key = receiptKey(tenantId, visitId, randomUUID());
    await storage.put(key, receipt.bytes, receipt.type);
    return { receiptKey: key, receiptType: receipt.type, receiptBytes: receipt.bytes.byteLength };
  }

  // Multipart: category, amount ("12.50"), note, and receipt (a photo or PDF, optional).
  r.post("/visits/:id/expenses", small, async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to add an expense");
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const { receipt, ...input } = await parseExpense(await c.req.parseBody().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const v = await visitForCosts(c, tx, id, CHECK_IN);
      if (!v) return null;
      await tx.insert(visitExpenses).values({ visitId: id, ...input, ...(await keep(c.var.tenantId, id, receipt)), createdBy: c.var.userId });
      const reopened = await costsChanged(c, tx, v);
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.clientId, { expenseAdded: input.category, amountCents: input.amountCents, receipt: receipt !== null, ...(reopened ? { decision: "reopened" } : {}) }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // D-164: the same fields, changed. A new receipt takes the old one's place; `receiptGone` takes it off; neither keeps it.
  r.put("/visits/:id/expenses/:expenseId", small, async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to change an expense");
    const { id, expenseId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(expenseId)) return fail(c, 404, "NOT_FOUND", "Not found");
    const form = await c.req.parseBody().catch(() => null);
    const { receipt, ...input } = await parseExpense(form);
    const gone = form?.receiptGone === "1";
    const saved = await inTenant(c, async (tx) => {
      const v = await visitForCosts(c, tx, id, CHECK_IN);
      if (!v) return null;
      const [was] = await tx.select().from(visitExpenses).where(and(eq(visitExpenses.id, expenseId), eq(visitExpenses.visitId, id)));
      if (!was) return null;
      const next = (await keep(c.var.tenantId, id, receipt)) ?? (gone ? { receiptKey: null, receiptType: null, receiptBytes: null } : {});
      await tx.update(visitExpenses).set({ ...input, ...next }).where(eq(visitExpenses.id, expenseId));
      const reopened = await costsChanged(c, tx, v);
      await tx.insert(auditEvents).values(
        audit(c, "update", "visit", id, v.clientId, {
          expenseChanged: input.category,
          was: was.category,
          amountCents: input.amountCents,
          wasCents: was.amountCents,
          receipt: receipt ? "new" : gone ? "removed" : "kept",
          ...(reopened ? { decision: "reopened" } : {}),
        }),
      );
      return { body: await visitDetail(tx, id), old: receipt || gone ? was.receiptKey : null };
    });
    if (!saved) return fail(c, 404, "NOT_FOUND", "No expense with that ID");
    if (saved.old) await storage.remove(saved.old);
    return c.json(saved.body);
  });

  r.delete("/visits/:id/expenses/:expenseId", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to remove an expense");
    const { id, expenseId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(expenseId)) return fail(c, 404, "NOT_FOUND", "Not found");
    const done = await inTenant(c, async (tx) => {
      const v = await visitForCosts(c, tx, id, CHECK_IN);
      if (!v) return null;
      const [gone] = await tx
        .delete(visitExpenses)
        .where(and(eq(visitExpenses.id, expenseId), eq(visitExpenses.visitId, id)))
        .returning({ category: visitExpenses.category, amountCents: visitExpenses.amountCents, key: visitExpenses.receiptKey });
      if (!gone) return null;
      const reopened = await costsChanged(c, tx, v);
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.clientId, { expenseRemoved: gone.category, amountCents: gone.amountCents, ...(reopened ? { decision: "reopened" } : {}) }));
      return { body: await visitDetail(tx, id), key: gone.key };
    });
    if (!done) return fail(c, 404, "NOT_FOUND", "No expense with that ID");
    if (done.key) await storage.remove(done.key);
    return c.json(done.body);
  });

  // The receipt, for the consultant and for whoever can read the visit. Audited as a view of the visit.
  r.get("/expenses/:id/receipt", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "No receipt with that ID");
    const row = await inTenant(c, async (tx) => {
      // Row security on visits keeps out a visit this person can't see.
      const [e] = await tx
        .select({ key: visitExpenses.receiptKey, type: visitExpenses.receiptType, visitId: visits.id, clientId: visits.clientId })
        .from(visitExpenses)
        .innerJoin(visits, eq(visits.id, visitExpenses.visitId))
        .where(eq(visitExpenses.id, id));
      if (!e?.key || !e.type) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "visit", e.visitId, e.clientId, { receipt: id }));
      return e;
    });
    if (!row) return fail(c, 404, "NOT_FOUND", "No receipt with that ID");
    const file = await storage.get(row.key!);
    if (!file) return fail(c, 404, "NOT_FOUND", "The receipt is missing from storage");
    return new Response(file.bytes as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": row.type!,
        "Content-Length": String(file.bytes.byteLength),
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  return r;
}
