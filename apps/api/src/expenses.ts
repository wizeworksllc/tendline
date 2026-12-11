// EXP-03: money a consultant spent for a visit besides mileage, with an
// optional photo of the receipt. Only the visit's own consultant adds or
// removes one, and only until the note is signed, like the miles (EXP-02).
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

const isCategory = (v: unknown): v is ExpenseCategory => typeof v === "string" && (EXPENSE_CATEGORIES as readonly string[]).includes(v);

/** The visit, when the signed-in person may change its expenses now. Throws Invalid with what to do otherwise. */
async function ownOpenVisit(c: Context<Env>, tx: Tx, id: string) {
  const [v] = await tx.select({ staffId: visits.staffId, clientId: visits.clientId, status: visits.status, checkInAt: visits.checkInAt }).from(visits).where(eq(visits.id, id));
  if (!v) return null;
  if (v.staffId !== c.var.userId) throw new Invalid("Only the consultant booked for this visit can add or remove its expenses");
  if (!v.checkInAt) throw new Invalid("Check in before you add an expense");
  if (v.status !== "in_progress") throw new Invalid("Expenses can change only until the note is signed");
  return v;
}

export function expenseRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const MB = Math.round(RECEIPT_MAX_BYTES / 1024 / 1024);

  // Multipart: category, amount ("12.50"), note, and receipt (a photo or PDF, optional).
  r.post(
    "/visits/:id/expenses",
    bodyLimit({ maxSize: RECEIPT_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", `The receipt must be ${MB} MB or smaller`) }),
    async (c) => {
      if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to add an expense");
      const id = c.req.param("id");
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
      const form = await c.req.parseBody().catch(() => null);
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

      const body = await inTenant(c, async (tx) => {
        const v = await ownOpenVisit(c, tx, id);
        if (!v) return null;
        const expenseId = randomUUID();
        const key = bytes ? receiptKey(c.var.tenantId, id, expenseId) : null;
        // The file first: a row never points at a file that is not there.
        if (bytes && key) await storage.put(key, bytes, type!);
        await tx.insert(visitExpenses).values({
          id: expenseId,
          visitId: id,
          category,
          amountCents,
          note,
          receiptKey: key,
          receiptType: bytes ? type : null,
          receiptBytes: bytes ? bytes.byteLength : null,
          createdBy: c.var.userId,
        });
        await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.clientId, { expenseAdded: category, amountCents, receipt: bytes !== null }));
        return visitDetail(tx, id);
      });
      return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", "Not found");
    },
  );

  r.delete("/visits/:id/expenses/:expenseId", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to remove an expense");
    const { id, expenseId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(expenseId)) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx) => {
      const v = await ownOpenVisit(c, tx, id);
      if (!v) return null;
      const gone = await tx
        .delete(visitExpenses)
        .where(and(eq(visitExpenses.id, expenseId), eq(visitExpenses.visitId, id)))
        .returning({ category: visitExpenses.category });
      if (!gone.length) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.clientId, { expenseRemoved: gone[0]!.category }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No expense with that ID");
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
