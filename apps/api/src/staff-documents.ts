// STAFF-05: files on a staff member's record: an offer letter, an ID, a
// certificate. The same rules as a client's documents (CLIENT-07): the bytes go
// to object storage keyed by IDs only, the type is read from the bytes, every
// open comes through here and is audited, and removing one archives it.
// Owner and Operations keep them; each person reads their own (0151, RLS).
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { auditEvents, staff, staffDocuments, withTenant, type Db, type Tx } from "@tendline/db";
import {
  DOCUMENT_MAX_BYTES,
  STAFF_DOCUMENT_KINDS,
  type Impact,
  type StaffDocument,
  type StaffDocumentKind,
  type StaffDocuments,
} from "@tendline/contracts";
import { staffDocumentKey, type StorageAdapter } from "@tendline/adapter-storage";
import { canAll } from "./access.ts";
import { audit } from "./audit.ts";
import { cleanName, sniff } from "./documents.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayOf } from "./time.ts";
import { Invalid, isoDate } from "./parse.ts";

const NO_PERSON = "No staff member with that ID";
const NO_DOCUMENT = "No document with that ID";

const isKind = (v: unknown): v is StaffDocumentKind => typeof v === "string" && (STAFF_DOCUMENT_KINDS as readonly string[]).includes(v);
const title = (v: unknown) => {
  const t = typeof v === "string" ? v.trim() : "";
  if (t.length < 1 || t.length > 160) throw new Invalid("Give the document a name of 160 characters or fewer");
  return t;
};
const expiry = (v: unknown) => (v === null || v === undefined || v === "" ? null : isoDate(v, "Expires on"));
const daysApart = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** One person's files, newest first. Row-level security leaves out any the reader may not see. */
async function documentsOf(tx: Tx, staffId: string): Promise<StaffDocuments> {
  const [day] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  const rows = await tx
    .select({ d: staffDocuments, by: staff.name, on: dayOf(staffDocuments.uploadedAt) })
    .from(staffDocuments)
    .leftJoin(staff, eq(staff.id, staffDocuments.uploadedBy))
    .where(and(eq(staffDocuments.staffId, staffId), isNull(staffDocuments.archivedAt)))
    .orderBy(desc(staffDocuments.uploadedAt));
  const items: StaffDocument[] = rows.map(({ d, by, on }) => ({
    id: d.id,
    kind: d.kind,
    title: d.title,
    fileName: d.fileName,
    contentType: d.contentType,
    sizeBytes: d.sizeBytes,
    expiresOn: d.expiresOn,
    daysLeft: d.expiresOn ? daysApart(day!.today, d.expiresOn) : null,
    uploadedOn: on!,
    uploadedBy: d.uploadedBy && by ? { id: d.uploadedBy, name: by } : null,
  }));
  return { items };
}

export function staffDocumentRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const personExists = async (tx: Tx, id: string) => (await tx.select({ id: staff.id }).from(staff).where(eq(staff.id, id))).length > 0;

  // The office reads anyone's files. The list is audited as a view of the staff record.
  r.get("/staff/:id/documents", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PERSON);
    // "R self": anyone else reads only their own, here or on /me/documents.
    if (!canAll(c.var.roles, "staff_documents", "read") && id !== c.var.userId) return fail(c, 403, "FORBIDDEN", "Only the office sees another person's documents");
    const body = await inTenant(c, async (tx) => {
      if (!(await personExists(tx, id))) return null;
      const list = await documentsOf(tx, id);
      await tx.insert(auditEvents).values(audit(c, "view", "staff_document", null, null, { staffId: id, count: list.items.length }));
      return list;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_PERSON);
  });

  // Each person reads their own files on Settings: Profile.
  r.get("/me/documents", async (c) => {
    const me = c.var.userId;
    if (!me) return c.json({ items: [] } satisfies StaffDocuments);
    return c.json(await inTenant(c, (tx) => documentsOf(tx, me)));
  });

  // Upload. Multipart: file, title, kind, expiresOn (optional, YYYY-MM-DD).
  r.post(
    "/staff/:id/documents",
    bodyLimit({ maxSize: DOCUMENT_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", "The file must be 20 MB or smaller") }),
    async (c) => {
      const id = c.req.param("id");
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PERSON);
      const form = await c.req.parseBody().catch(() => null);
      const file = form?.file;
      if (!(file instanceof File) || file.size === 0) throw new Invalid("Choose a file to upload");
      if (file.size > DOCUMENT_MAX_BYTES) throw new Invalid("The file must be 20 MB or smaller");
      const name = title(form?.title);
      if (!isKind(form?.kind)) throw new Invalid("Choose what kind of document this is");
      const kind = form.kind;
      const expiresOn = expiry(form?.expiresOn);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const contentType = sniff(bytes);
      if (!contentType) throw new Invalid("This file is not a PDF or a photo. Upload a PDF, or a JPEG, PNG or HEIC photo.");

      const body = await inTenant(c, async (tx) => {
        if (!(await personExists(tx, id))) return null;
        const documentId = randomUUID();
        const blobKey = staffDocumentKey(c.var.tenantId, id, documentId);
        // The file first: a row never points at a file that is not there.
        await storage.put(blobKey, bytes, contentType);
        await tx.insert(staffDocuments).values({
          id: documentId,
          staffId: id,
          kind,
          title: name,
          fileName: cleanName(file.name),
          contentType,
          sizeBytes: bytes.byteLength,
          sha256: createHash("sha256").update(bytes).digest("hex"),
          blobKey,
          expiresOn,
          uploadedBy: c.var.userId,
          updatedBy: c.var.userId,
        });
        await tx.insert(auditEvents).values(audit(c, "create", "staff_document", documentId, null, { staffId: id, kind, contentType, sizeBytes: bytes.byteLength }));
        return documentsOf(tx, id);
      });
      return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_PERSON);
    },
  );

  // Open the file: the office, or the person it belongs to (row-level security). Every open is audited.
  r.get("/staff-documents/:id/file", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const row = await inTenant(c, async (tx) => {
      const [d] = await tx.select().from(staffDocuments).where(and(eq(staffDocuments.id, id), isNull(staffDocuments.archivedAt)));
      if (!d) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "staff_document", d.id, null, { staffId: d.staffId, file: true }));
      return d;
    });
    if (!row) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const file = await storage.get(row.blobKey);
    if (!file) return fail(c, 404, "NOT_FOUND", "The file is missing from storage");
    const download = c.req.query("download") === "1";
    return new Response(file.bytes as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": row.contentType,
        "Content-Length": String(file.bytes.byteLength),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  // Rename, re-kind or change the expiry. The file itself never changes.
  r.patch("/staff-documents/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const raw = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") throw new Invalid("Send the changes as JSON");
    const set: Partial<typeof staffDocuments.$inferInsert> = {};
    if ("title" in raw) set.title = title(raw.title);
    if ("kind" in raw) {
      if (!isKind(raw.kind)) throw new Invalid("Choose what kind of document this is");
      set.kind = raw.kind;
    }
    if ("expiresOn" in raw) set.expiresOn = expiry(raw.expiresOn);
    const fields = Object.keys(set);
    if (fields.length === 0) throw new Invalid("Nothing to change");
    const body = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(staffDocuments)
        .set({ ...set, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(and(eq(staffDocuments.id, id), isNull(staffDocuments.archivedAt)))
        .returning({ staffId: staffDocuments.staffId });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "staff_document", id, null, { staffId: row.staffId, fields }));
      return documentsOf(tx, row.staffId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
  });

  r.get("/staff-documents/:id/impact", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const [d] = await inTenant(c, (tx) => tx.select({ title: staffDocuments.title }).from(staffDocuments).where(and(eq(staffDocuments.id, id), isNull(staffDocuments.archivedAt))));
    if (!d) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    return c.json({
      lines: [
        { tone: "main", result: `${d.title} leaves the record`, detail: "Nobody can open it from the staff record or their profile." },
        { tone: "none", result: "The file is kept", detail: "It stays in storage for the retention period, and the audit log keeps every open." },
      ],
    } satisfies Impact);
  });

  // Take a file off the record. The row and the file stay for the retention period.
  r.post("/staff-documents/:id/archive", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const body = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(staffDocuments)
        .set({ archivedAt: new Date(), updatedAt: new Date(), updatedBy: c.var.userId })
        .where(and(eq(staffDocuments.id, id), isNull(staffDocuments.archivedAt)))
        .returning({ staffId: staffDocuments.staffId });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "staff_document", id, null, { staffId: row.staffId, archived: true }));
      return documentsOf(tx, row.staffId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
  });

  return r;
}
