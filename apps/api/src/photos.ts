// PLAT-12: a photo of a staff member, a client or a facility. Staff add their
// own; Owner and Operations add anyone's (staff records); those who edit a
// client add the client's; those who change settings add a facility's. Which
// of these a request may do is the route table's job (access.ts).
//
// A picture is decoded and saved again as a square WebP at upload, which drops
// what the camera kept in the file, such as where it was taken (as D-50). A new
// photo replaces the row, so the address the apps open it at changes with it.
//
// A client's photo is client data: it is read under the client's scope (0150),
// opened only through this API by staff who see the client, and never sent to
// the portal, in an email or in a notice. Its address holds the photo's ID only.
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { and, eq, inArray, sql } from "drizzle-orm";
import { auditEvents, clients, facilities, profilePhotos, staff, withTenant, type Db, type Tx } from "@tendline/db";
import { photoKey, type StorageAdapter } from "@tendline/adapter-storage";
import {
  PHOTO_CONSENT_FROM,
  PROFILE_PHOTO_MIN_SIZE,
  PROFILE_PHOTO_SIZE,
  SITE_PHOTO_MAX_BYTES,
  SITE_PHOTO_MAX_PIXELS,
  type PhotoAnswer,
  type PhotoConsent,
  type PhotoConsentFrom,
} from "@tendline/contracts";
import { audit, auditSeen } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { Invalid, isoDate } from "./parse.ts";
import { readImage } from "./site-images.ts";

/** The column that says whose photo a row is. */
type Whose = "staffId" | "clientId" | "facilityId";

const NO_PHOTO = "No photo with that ID";
const TOO_LARGE = "A photo must be 8 MB or smaller";

/**
 * PLAT-12: the photo as it is kept: square, PROFILE_PHOTO_SIZE on a side, cut
 * around what stands out most (in a portrait, the face), as WebP. Throws
 * Invalid for a file that is not a photo, or one too small or too large.
 */
export async function squarePhoto(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes.byteLength > SITE_PHOTO_MAX_BYTES) throw new Invalid(TOO_LARGE);
  const facts = readImage(bytes);
  if (!facts || facts.contentType === "image/svg+xml") {
    throw new Invalid("This file is not a photo. Upload a JPEG, PNG or WebP. A phone's HEIC photo can be saved as JPEG first.");
  }
  const width = facts.width ?? 0;
  const height = facts.height ?? 0;
  if (width * height > SITE_PHOTO_MAX_PIXELS) throw new Invalid("This photo is too large. Save it at 6000 pixels wide or smaller, and upload it again.");
  if (width < PROFILE_PHOTO_MIN_SIZE || height < PROFILE_PHOTO_MIN_SIZE) throw new Invalid(`A photo must be at least ${PROFILE_PHOTO_MIN_SIZE} pixels wide and tall`);
  try {
    const out = await sharp(bytes, { limitInputPixels: SITE_PHOTO_MAX_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: PROFILE_PHOTO_SIZE, height: PROFILE_PHOTO_SIZE, fit: "cover", position: sharp.strategy.attention })
      .webp({ quality: 82 })
      .toBuffer();
    return new Uint8Array(out);
  } catch {
    throw new Invalid("This photo could not be read. Save it again as a JPEG or PNG, and upload it again.");
  }
}

/** PLAT-12: the photo ID of each of these staff members, clients or facilities that has one. */
export async function photosOf(tx: Tx, whose: Whose, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const rows = await tx.select({ id: profilePhotos.id, owner: profilePhotos[whose] }).from(profilePhotos).where(inArray(profilePhotos[whose], ids));
  return new Map(rows.filter((r) => r.owner).map((r) => [r.owner!, r.id]));
}

/** D-131: a client's photo with the consent on file for it, for the client's record. */
export async function clientPhoto(tx: Tx, clientId: string): Promise<{ photoId: string | null; photoConsent: PhotoConsent | null }> {
  const [p] = await tx
    .select({ id: profilePhotos.id, from: profilePhotos.consentFrom, on: profilePhotos.consentOn })
    .from(profilePhotos)
    .where(eq(profilePhotos.clientId, clientId));
  return { photoId: p?.id ?? null, photoConsent: p?.from && p.on ? { from: p.from, on: p.on } : null };
}

/** The photo file from a multipart form's "file", and for a client the consent beside it. */
async function uploaded(c: Context<Env>, whose: Whose): Promise<{ bytes: Uint8Array; consent: PhotoConsent | null }> {
  const form = await c.req.parseBody().catch(() => null);
  const file = form?.file;
  if (!(file instanceof File) || file.size === 0) throw new Invalid("Choose a photo to upload");
  // D-131: an individual's photo is kept only with consent on file. Checked before the file is read.
  const consent = whose === "clientId" ? consentOf(form?.consentFrom, form?.consentOn) : null;
  return { bytes: await squarePhoto(new Uint8Array(await file.arrayBuffer())), consent };
}

function consentOf(from: unknown, on: unknown): PhotoConsent {
  if (typeof from !== "string" || !(PHOTO_CONSENT_FROM as readonly string[]).includes(from)) {
    throw new Invalid("Say who agreed to this photo: the individual, a parent, a guardian or a conservator");
  }
  return { from: from as PhotoConsentFrom, on: isoDate(on, "The day they agreed") };
}

/** What the audit entry keeps to say whose photo it was. A client's is the entry's client. */
const ownerDetail = (whose: Whose, ownerId: string) => (whose === "clientId" ? {} : { [whose]: ownerId });

export function photoRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const limit = bodyLimit({ maxSize: SITE_PHOTO_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", TOO_LARGE) });

  /**
   * Whether the staff member, client or facility is there for this reader to change. A client is
   * only when they are the reader's own: one seen from the crisis line alone is not (0031).
   */
  async function exists(tx: Tx, whose: Whose, id: string): Promise<boolean> {
    const table = whose === "staffId" ? staff : whose === "clientId" ? clients : facilities;
    const own = whose === "clientId" ? sql`app.client_is_own(${clients.id})` : undefined;
    const [row] = await tx.select({ id: table.id }).from(table).where(and(eq(table.id, id), own));
    return Boolean(row);
  }

  /** Keep the new photo and drop the old one's row. The old file stays in storage, unreachable. */
  async function put(c: Context<Env>, whose: Whose, ownerId: string): Promise<PhotoAnswer | null> {
    const { bytes, consent } = await uploaded(c, whose);
    return inTenant(c, async (tx) => {
      if (!(await exists(tx, whose, ownerId))) return null;
      if (consent) {
        // The agency's day (D-26): consent is given on a day that has come.
        const [day] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
        if (consent.on > day!.today) throw new Invalid("The day they agreed can't be after today");
      }
      const id = randomUUID();
      const blobKey = photoKey(c.var.tenantId, id);
      // The file first: a row never points at a file that is not there.
      await storage.put(blobKey, bytes, "image/webp");
      await tx.delete(profilePhotos).where(eq(profilePhotos[whose], ownerId));
      await tx.insert(profilePhotos).values({
        id,
        staffId: whose === "staffId" ? ownerId : null,
        clientId: whose === "clientId" ? ownerId : null,
        facilityId: whose === "facilityId" ? ownerId : null,
        blobKey,
        contentType: "image/webp",
        sizeBytes: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        consentFrom: consent?.from ?? null,
        consentOn: consent?.on ?? null,
        createdBy: c.var.userId,
      });
      await tx
        .insert(auditEvents)
        .values(audit(c, "update", "photo", id, whose === "clientId" ? ownerId : null, { ...ownerDetail(whose, ownerId), ...(consent ? { consentFrom: consent.from, consentOn: consent.on } : {}) }));
      return { photoId: id };
    });
  }

  async function remove(c: Context<Env>, whose: Whose, ownerId: string): Promise<PhotoAnswer | null> {
    return inTenant(c, async (tx) => {
      if (!(await exists(tx, whose, ownerId))) return null;
      const gone = await tx.delete(profilePhotos).where(eq(profilePhotos[whose], ownerId)).returning({ id: profilePhotos.id });
      if (gone[0]) await tx.insert(auditEvents).values(audit(c, "update", "photo", gone[0].id, whose === "clientId" ? ownerId : null, { ...ownerDetail(whose, ownerId), removed: true }));
      return { photoId: null };
    });
  }

  /** The routes for one kind of owner: PUT sets the photo (multipart "file"), DELETE takes it off. */
  const owner = (path: string, whose: Whose, missing: string) => {
    r.put(path, limit, async (c) => {
      const id = c.req.param("id")!;
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", missing);
      const out = await put(c, whose, id);
      return out ? c.json(out) : fail(c, 404, "NOT_FOUND", missing);
    });
    r.delete(path, async (c) => {
      const id = c.req.param("id")!;
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", missing);
      const out = await remove(c, whose, id);
      return out ? c.json(out) : fail(c, 404, "NOT_FOUND", missing);
    });
  };
  owner("/staff/:id/photo", "staffId", "No staff member with that ID");
  owner("/clients/:id/photo", "clientId", "No individual with that ID");
  owner("/settings/facilities/:id/photo", "facilityId", "No facility with that ID");

  // The reader's own photo. Support access and local development without a sign-in have no person.
  const self = (c: Context<Env>) => {
    if (!c.var.userId) throw new Invalid("Sign in as a staff member to change your own photo");
    return c.var.userId;
  };
  r.put("/me/photo", limit, async (c) => c.json(await put(c, "staffId", self(c))));
  r.delete("/me/photo", async (c) => c.json(await remove(c, "staffId", self(c))));

  // Open a photo. A client's is there only for those who see the client, and is never kept by a browser or proxy.
  r.get("/photos/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PHOTO);
    const row = await inTenant(c, async (tx) => {
      const [p] = await tx.select({ blobKey: profilePhotos.blobKey, clientId: profilePhotos.clientId }).from(profilePhotos).where(eq(profilePhotos.id, id));
      if (p?.clientId) await auditSeen(tx, audit(c, "view", "photo", id, p.clientId));
      return p ?? null;
    });
    if (!row) return fail(c, 404, "NOT_FOUND", NO_PHOTO);
    const file = await storage.get(row.blobKey);
    if (!file) return fail(c, 404, "NOT_FOUND", "The photo is missing from storage");
    return new Response(file.bytes as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(file.bytes.byteLength),
        // A staff member's or facility's photo never changes at its address; a client's is a record.
        "Cache-Control": row.clientId ? "private, no-store" : "private, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  return r;
}
