// Files on a client's record (CLIENT-07). The bytes go to object storage under
// the agency's own folder, keyed by IDs only; the row says what the file is.
// Nobody gets a link to the file itself: every open comes through here, after
// the same tenant check as every other record, and is an audit event (PLAT-03). A file
// never changes after the upload. Removing one archives it; the file stays for
// the retention period.
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { auditEvents, clients, documents, staff, withTenant, type Db, type Tx } from "@tendline/db";
import {
  DOCUMENT_KINDS,
  DOCUMENT_MAX_BYTES,
  type ClientDocument,
  type ClientDocuments,
  type DocumentKind,
  type DocumentType,
  type Impact,
} from "@tendline/contracts";
import { documentKey, type StorageAdapter } from "@tendline/adapter-storage";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayOf } from "./time.ts";
import { Invalid } from "./parse.ts";

const NO_CLIENT = "No individual with that ID";
const NO_DOCUMENT = "No document with that ID";

/**
 * What the file's first bytes say it is. The browser's claim is not trusted:
 * a file is stored only when its bytes match a type the record takes.
 */
export function sniff(bytes: Uint8Array): DocumentType | null {
  const at = (i: number, ...want: number[]) => want.every((b, k) => bytes[i + k] === b);
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf"; // %PDF-
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  // ISO media: "ftyp" at byte 4, then a HEIF brand.
  if (at(4, 0x66, 0x74, 0x79, 0x70)) {
    const brand = String.fromCharCode(...bytes.slice(8, 12));
    if (["heic", "heix", "heim", "heis", "mif1", "msf1"].includes(brand)) return "image/heic";
  }
  return null;
}

const isKind = (v: unknown): v is DocumentKind => typeof v === "string" && (DOCUMENT_KINDS as readonly string[]).includes(v);

/** A file name safe to show and to send back: no path, no control characters, at most 200 characters. */
export const cleanName = (name: string) =>
  name
    .split(/[\\/]/)
    .pop()!
    .replace(/\p{Cc}/gu, "")
    .trim()
    .slice(-200) || "file";

async function documentsOf(tx: Tx, clientId: string): Promise<ClientDocuments | null> {
  const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId));
  if (!client) return null;
  const rows = await tx
    .select({ d: documents, by: staff.name, on: dayOf(documents.uploadedAt) })
    .from(documents)
    .leftJoin(staff, eq(staff.id, documents.uploadedBy))
    .where(and(eq(documents.clientId, clientId), isNull(documents.archivedAt)))
    .orderBy(desc(documents.uploadedAt));
  const items: ClientDocument[] = rows.map(({ d, by, on }) => ({
    id: d.id,
    kind: d.kind,
    title: d.title,
    fileName: d.fileName,
    contentType: d.contentType,
    sizeBytes: d.sizeBytes,
    familyCanSee: d.familyCanSee,
    uploadedOn: on!,
    uploadedBy: d.uploadedBy && by ? { id: d.uploadedBy, name: by } : null,
  }));
  return { items };
}

export function documentRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/clients/:id/documents", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const body = await inTenant(c, async (tx) => {
      const list = await documentsOf(tx, id);
      if (list) await tx.insert(auditEvents).values(audit(c, "view", "document", null, id, { count: list.items.length }));
      return list;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  // CLIENT-07: upload a file. Multipart: file, title, kind, familyCanSee ("1" to share with the family now).
  r.post(
    "/clients/:id/documents",
    // The file plus room for the form fields around it.
    bodyLimit({ maxSize: DOCUMENT_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", "The file must be 20 MB or smaller") }),
    async (c) => {
      const id = c.req.param("id");
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
      const form = await c.req.parseBody().catch(() => null);
      const file = form?.file;
      if (!(file instanceof File) || file.size === 0) throw new Invalid("Choose a file to upload");
      if (file.size > DOCUMENT_MAX_BYTES) throw new Invalid("The file must be 20 MB or smaller");
      const title = typeof form?.title === "string" ? form.title.trim() : "";
      if (title.length < 1 || title.length > 160) throw new Invalid("Give the document a name of 160 characters or fewer");
      if (!isKind(form?.kind)) throw new Invalid("Choose what kind of document this is");
      const kind = form.kind;
      const familyCanSee = form?.familyCanSee === "1";

      const bytes = new Uint8Array(await file.arrayBuffer());
      const contentType = sniff(bytes);
      if (!contentType) throw new Invalid("This file is not a PDF or a photo. Upload a PDF, or a JPEG, PNG or HEIC photo.");

      const body = await inTenant(c, async (tx) => {
        const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, id));
        if (!client) return null;
        const documentId = randomUUID();
        const blobKey = documentKey(c.var.tenantId, id, documentId);
        // The file first: a row never points at a file that is not there. A file
        // with no row (the insert failed) is unreachable and swept with the bucket's lifecycle rule.
        await storage.put(blobKey, bytes, contentType);
        await tx.insert(documents).values({
          id: documentId,
          clientId: id,
          kind,
          title,
          fileName: cleanName(file.name),
          contentType,
          sizeBytes: bytes.byteLength,
          sha256: createHash("sha256").update(bytes).digest("hex"),
          blobKey,
          familyCanSee,
          uploadedBy: c.var.userId,
          updatedBy: c.var.userId,
        });
        await tx.insert(auditEvents).values(audit(c, "create", "document", documentId, id, { kind, contentType, sizeBytes: bytes.byteLength }));
        if (familyCanSee) await tx.insert(auditEvents).values(audit(c, "share", "document", documentId, id, { with: "family" }));
        return documentsOf(tx, id);
      });
      return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
    },
  );

  // Open the file. Sent from here, never from a storage link, so every open is checked and logged.
  r.get("/documents/:id/file", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const row = await inTenant(c, async (tx) => {
      const [d] = await tx.select().from(documents).where(and(eq(documents.id, id), isNull(documents.archivedAt)));
      if (!d) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "document", d.id, d.clientId, { file: true }));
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
        // A record: never kept by a browser or a proxy.
        "Cache-Control": "private, no-store",
        // Only PDFs and photos are stored (sniffed at upload), and the browser may not guess otherwise.
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  // Rename, re-kind, or share with the family (or stop sharing). The file itself never changes.
  r.patch("/documents/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const raw = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") throw new Invalid("Send the changes as JSON");
    const set: Partial<typeof documents.$inferInsert> = {};
    if ("title" in raw) {
      const t = typeof raw.title === "string" ? raw.title.trim() : "";
      if (t.length < 1 || t.length > 160) throw new Invalid("Give the document a name of 160 characters or fewer");
      set.title = t;
    }
    if ("kind" in raw) {
      if (!isKind(raw.kind)) throw new Invalid("Choose what kind of document this is");
      set.kind = raw.kind;
    }
    if ("familyCanSee" in raw) {
      if (typeof raw.familyCanSee !== "boolean") throw new Invalid("familyCanSee must be true or false");
      set.familyCanSee = raw.familyCanSee;
    }
    const fields = Object.keys(set);
    if (fields.length === 0) throw new Invalid("Nothing to change");
    const body = await inTenant(c, async (tx) => {
      const [before] = await tx.select({ clientId: documents.clientId, familyCanSee: documents.familyCanSee }).from(documents).where(and(eq(documents.id, id), isNull(documents.archivedAt)));
      if (!before) return null;
      await tx.update(documents).set({ ...set, updatedAt: new Date(), updatedBy: c.var.userId }).where(eq(documents.id, id));
      const shareChanged = set.familyCanSee !== undefined && set.familyCanSee !== before.familyCanSee;
      if (shareChanged) {
        await tx.insert(auditEvents).values(audit(c, "share", "document", id, before.clientId, { with: "family", shared: set.familyCanSee }));
      }
      const others = fields.filter((f) => f !== "familyCanSee");
      if (others.length) await tx.insert(auditEvents).values(audit(c, "update", "document", id, before.clientId, { fields: others }));
      return documentsOf(tx, before.clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
  });

  // What removing a document does, for the confirm dialog.
  r.get("/documents/:id/impact", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const d = await inTenant(c, async (tx) => {
      const [row] = await tx.select({ title: documents.title, familyCanSee: documents.familyCanSee }).from(documents).where(and(eq(documents.id, id), isNull(documents.archivedAt)));
      return row ?? null;
    });
    if (!d) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const lines: Impact["lines"] = [{ tone: "main", result: `${d.title} leaves the record`, detail: "Staff can no longer open it from the Documents tab." }];
    if (d.familyCanSee) lines.push({ tone: "main", result: "The family stops seeing it", detail: "It leaves the family portal at once." });
    lines.push({ tone: "none", result: "The file is kept", detail: "It stays in storage for the retention period, and the audit log keeps every open." });
    return c.json({ lines } satisfies Impact);
  });

  // Take a document off the record. The row and the file stay for the retention period.
  r.post("/documents/:id/archive", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
    const body = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(documents)
        .set({ archivedAt: new Date(), familyCanSee: false, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(and(eq(documents.id, id), isNull(documents.archivedAt)))
        .returning({ clientId: documents.clientId });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "document", id, row.clientId, { archived: true }));
      return documentsOf(tx, row.clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_DOCUMENT);
  });

  return r;
}
