// WEB-08: the images an agency uploads for its public website. What a file is
// and how big it is are read from its bytes, never from its name. A drawing
// (SVG) is text that could carry a script, so one with anything active in it
// is refused; the website also only ever shows it through <img>, where
// scripts never run, and serves it with a policy that blocks them.
//
// A picture is decoded and saved again as WebP when it is uploaded: a photo at
// each width a screen needs (sitePhotoWidths), a brand picture at one size.
// Saving it again also drops what the camera kept in the file, such as where
// the photo was taken. The website then sends the size it needs, and nothing
// has to resize a photo when a page is drawn.
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { and, asc, eq, inArray } from "drizzle-orm";
import { auditEvents, siteImages, staff, websiteTeam, withTenant, type Db, type Tx } from "@tendline/db";
import { siteImageKey, type StorageAdapter } from "@tendline/adapter-storage";
import {
  BRAND_IMAGE_MAX_BYTES,
  BRAND_IMAGE_SLOTS,
  SITE_IMAGE_SLOTS,
  SITE_PHOTO_MAX_BYTES,
  SITE_PHOTO_MAX_PIXELS,
  SITE_PHOTO_MIN_WIDTH,
  SITE_PHOTO_WIDTH,
  PORTRAIT_MIN_SIZE,
  PORTRAIT_SIZE,
  sitePhotoWidths,
  type SiteImage,
  type SiteImageSlot,
  type StoredImageSlot,
  type WebsiteTeamMember,
  type SiteImageType,
} from "@tendline/contracts";
import type { AgencyArt } from "@tendline/documents";
import { audit } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { Invalid, parseWebsiteTeam } from "./parse.ts";

// One picture at a time, and nothing kept between them: the API's memory stays small.
sharp.cache(false);
sharp.concurrency(1);

/** A brand picture is kept at most this many pixels on its longest side. */
const BRAND_PICTURE_SIZE = 1024;

/**
 * PLAT-10, D-38: a brand image's copy for email, kept at <key>/email. Mail
 * clients show no drawing (SVG), and Outlook on Windows shows no WebP, so it
 * is a PNG, at most this big: about four times the size the header band
 * shows it, for sharp screens.
 */
const EMAIL_BOX = { width: 600, height: 128 };

/** The email copy of a brand image: a PNG that fits EMAIL_BOX. */
export async function emailPicture(bytes: Uint8Array, facts: ImageFacts): Promise<Uint8Array> {
  // A drawing is drawn at the size it is needed, so its edges stay sharp.
  const scale = Math.min(EMAIL_BOX.width / (facts.width ?? EMAIL_BOX.width), EMAIL_BOX.height / (facts.height ?? EMAIL_BOX.height));
  const input = facts.contentType === "image/svg+xml" ? sharp(bytes, { density: Math.min(2400, Math.max(1, Math.ceil(72 * scale))) }) : sharp(bytes);
  const out = await input.resize({ ...EMAIL_BOX, fit: "inside" }).png({ compressionLevel: 9 }).toBuffer();
  return new Uint8Array(out);
}

export interface SavedImage {
  contentType: SiteImageType;
  width: number | null;
  height: number | null;
  /** The bytes kept at the image's key. */
  main: Uint8Array;
  /** A photo's smaller widths, each kept at <key>/<width>. */
  smaller: { width: number; bytes: Uint8Array }[];
}

/**
 * WEB-08: what is kept for an upload. A drawing as it came; a picture decoded
 * and saved again as WebP, turned the way the camera says, with nothing else
 * from the file. Throws Invalid for a picture that will not decode.
 */
export async function saveImage(slot: StoredImageSlot, bytes: Uint8Array, facts: ImageFacts): Promise<SavedImage> {
  if (facts.contentType === "image/svg+xml") return { ...facts, main: bytes, smaller: [] };
  const decode = () => sharp(bytes, { limitInputPixels: SITE_PHOTO_MAX_PIXELS, failOn: "error" }).rotate();
  try {
    if (slot === "portrait") {
      // WEB-09: square, cut around what stands out most, which in a portrait is the face.
      const { data, info } = await decode()
        .resize({ width: PORTRAIT_SIZE, height: PORTRAIT_SIZE, fit: "cover", position: sharp.strategy.attention })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      return { contentType: "image/webp", width: info.width, height: info.height, main: new Uint8Array(data), smaller: [] };
    }
    if (isBrand(slot)) {
      const { data, info } = await decode()
        .resize({ width: BRAND_PICTURE_SIZE, height: BRAND_PICTURE_SIZE, fit: "inside", withoutEnlargement: true })
        .webp({ lossless: true })
        .toBuffer({ resolveWithObject: true });
      return { contentType: "image/webp", width: info.width, height: info.height, main: new Uint8Array(data), smaller: [] };
    }
    const { data, info } = await decode().resize({ width: SITE_PHOTO_WIDTH, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    const smaller = [];
    for (const width of sitePhotoWidths(info.width).slice(0, -1)) {
      const out = await decode().resize({ width }).webp({ quality: 78 }).toBuffer();
      smaller.push({ width, bytes: new Uint8Array(out) });
    }
    return { contentType: "image/webp", width: info.width, height: info.height, main: new Uint8Array(data), smaller };
  } catch {
    throw new Invalid("This picture could not be read. Save it again as a JPEG or PNG, and upload it again.");
  }
}

export interface ImageFacts {
  contentType: SiteImageType;
  width: number | null;
  height: number | null;
}

const isBrand = (slot: StoredImageSlot) => (BRAND_IMAGE_SLOTS as readonly string[]).includes(slot);
const isSlot = (v: string): v is SiteImageSlot => (SITE_IMAGE_SLOTS as readonly string[]).includes(v);

/** The size in a JPEG's frame header: the first start-of-frame marker after the markers before it. */
function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1]!;
    // Fill bytes, and markers with no length.
    if (marker === 0xff) { i += 1; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) { i += 2; continue; }
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return { height: (b[i + 5]! << 8) | b[i + 6]!, width: (b[i + 7]! << 8) | b[i + 8]! };
    i += 2 + ((b[i + 2]! << 8) | b[i + 3]!);
  }
  return null;
}

/** The size in a WebP's first chunk: lossy, lossless or extended. */
function webpSize(b: Uint8Array): { width: number; height: number } | null {
  const chunk = String.fromCharCode(...b.slice(12, 16));
  if (chunk === "VP8 " && b.length > 30) return { width: (b[26]! | (b[27]! << 8)) & 0x3fff, height: (b[28]! | (b[29]! << 8)) & 0x3fff };
  if (chunk === "VP8L" && b.length > 25 && b[20] === 0x2f) {
    return { width: 1 + (b[21]! | ((b[22]! & 0x3f) << 8)), height: 1 + ((b[22]! >> 6) | (b[23]! << 2) | ((b[24]! & 0x0f) << 10)) };
  }
  if (chunk === "VP8X" && b.length > 30) return { width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)), height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)) };
  return null;
}

/** Anything in a drawing that could run, load something from elsewhere, or expand into a huge file. */
const ACTIVE_SVG = /<script|<foreignObject|<!ENTITY|<!DOCTYPE|<iframe|<embed|<object|\son[a-z]+\s*=|javascript:|@import|(?:xlink:)?href\s*=\s*["'](?!#|data:image\/)|url\(\s*["']?(?!#|data:image\/)/i;

/** A drawing's size from its viewBox, else its width and height in pixels. */
function svgSize(text: string): { width: number; height: number } | null {
  const tag = /<svg\b[^>]*>/i.exec(text)?.[0] ?? "";
  const box = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(tag);
  const w = box?.[1] ?? /\swidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i.exec(tag)?.[1];
  const h = box?.[2] ?? /\sheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i.exec(tag)?.[1];
  const width = Math.round(Number(w));
  const height = Math.round(Number(h));
  return width > 0 && height > 0 ? { width, height } : null;
}

/**
 * What an uploaded image is, from its bytes: PNG, JPEG, WebP or a drawing
 * (SVG), with its size. Null for anything else. Throws for a drawing with
 * something active in it.
 */
export function readImage(bytes: Uint8Array): ImageFacts | null {
  const at = (i: number, ...want: number[]) => want.every((x, k) => bytes[i + k] === x);
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) && bytes.length > 24) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { contentType: "image/png", width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (at(0, 0xff, 0xd8, 0xff)) {
    const size = jpegSize(bytes);
    return size ? { contentType: "image/jpeg", ...size } : null;
  }
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) {
    const size = webpSize(bytes);
    return size ? { contentType: "image/webp", ...size } : null;
  }
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, BRAND_IMAGE_MAX_BYTES));
  const start = text.replace(/^\uFEFF/, "").replace(/^\s*(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*/, "");
  if (!/^<svg[\s>]/i.test(start)) return null;
  if (ACTIVE_SVG.test(text)) throw new Invalid("This drawing has scripts, links or other active parts. Export it again as a plain SVG, or upload a PNG.");
  const size = svgSize(start);
  return { contentType: "image/svg+xml", width: size?.width ?? null, height: size?.height ?? null };
}

/** WEB-08: why an image cannot go in this slot, or null when it can. */
export function slotProblem(slot: StoredImageSlot, facts: ImageFacts, sizeBytes: number): string | null {
  if (slot === "portrait") {
    if (facts.contentType === "image/svg+xml") return "A portrait must be a JPEG, PNG or WebP picture";
    if (sizeBytes > SITE_PHOTO_MAX_BYTES) return "A portrait must be 8 MB or smaller";
    if ((facts.width ?? 0) * (facts.height ?? 0) > SITE_PHOTO_MAX_PIXELS) return "This photo is too large. Save it at 6000 pixels wide or smaller, and upload it again.";
    if ((facts.width ?? 0) < PORTRAIT_MIN_SIZE || (facts.height ?? 0) < PORTRAIT_MIN_SIZE) return `A portrait must be at least ${PORTRAIT_MIN_SIZE} pixels wide and tall`;
    return null;
  }
  if (isBrand(slot)) {
    if (sizeBytes > BRAND_IMAGE_MAX_BYTES) return "A logo, icon or wordmark must be 2 MB or smaller";
    const raster = facts.contentType !== "image/svg+xml";
    if (!facts.width || !facts.height) return null;
    const ratio = facts.width / facts.height;
    if (slot === "icon") {
      if (ratio < 0.8 || ratio > 1.25) return "An icon is square. Upload the mark on its own, without the name.";
      if (raster && facts.width < 128) return "An icon must be at least 128 pixels wide. Upload a larger one, or an SVG.";
      return null;
    }
    if (ratio < 1.5) return "A logo or wordmark is wider than it is tall. For the square mark on its own, use Icon.";
    if (raster && facts.height < 48) return "This image is too small to look sharp. Upload one at least 48 pixels tall, or an SVG.";
    return null;
  }
  if (facts.contentType === "image/svg+xml") return "A photo must be a JPEG, PNG or WebP picture";
  if (sizeBytes > SITE_PHOTO_MAX_BYTES) return "A photo must be 8 MB or smaller";
  if ((facts.width ?? 0) * (facts.height ?? 0) > SITE_PHOTO_MAX_PIXELS) return "This photo is too large. Save it at 6000 pixels wide or smaller, and upload it again.";
  if ((facts.width ?? 0) < SITE_PHOTO_MIN_WIDTH) return `A photo must be at least ${SITE_PHOTO_MIN_WIDTH} pixels wide, so it looks sharp on a large screen`;
  return null;
}

/** The agency's images in slot order, each with the website's address for it. */
export async function imagesOf(tx: Tx): Promise<SiteImage[]> {
  const rows = await tx.select().from(siteImages).orderBy(asc(siteImages.createdAt));
  return SITE_IMAGE_SLOTS.flatMap((slot) => {
    const r = rows.find((x) => x.slot === slot);
    return r ? [asImage(r)] : [];
  });
}

const asImage = (r: typeof siteImages.$inferSelect): SiteImage => ({
  slot: r.slot,
  src: `/media/${r.id}`,
  contentType: r.contentType,
  width: r.width,
  height: r.height,
  alt: r.altEn && r.altEs ? { en: r.altEn, es: r.altEs } : null,
});

/** WEB-09: the people shown on the website, in the agency's order, then by name. Active staff only. */
export async function teamOf(tx: Tx): Promise<WebsiteTeamMember[]> {
  const rows = await tx
    .select({ staffId: websiteTeam.staffId, name: staff.name, titleEn: websiteTeam.titleEn, titleEs: websiteTeam.titleEs, position: websiteTeam.position })
    .from(websiteTeam)
    .innerJoin(staff, eq(staff.id, websiteTeam.staffId))
    .where(eq(staff.active, true))
    .orderBy(asc(websiteTeam.position), asc(staff.name));
  const ids = rows.map((r) => r.staffId);
  const portraits = ids.length ? await tx.select().from(siteImages).where(and(eq(siteImages.slot, "portrait"), inArray(siteImages.staffId, ids))) : [];
  return rows.map((r) => {
    const p = portraits.find((x) => x.staffId === r.staffId);
    return { staffId: r.staffId, name: r.name, title: { en: r.titleEn, es: r.titleEs }, position: r.position, portrait: p ? asImage(p) : null };
  });
}

const altText = (v: unknown, label: string): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length < 1 || s.length > 200) throw new Invalid(`Describe the photo ${label}, in 200 characters or fewer`);
  return s;
};

/** WEB-08: upload, replace and remove the website's images (Settings: Website). */
export function siteImageRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // Multipart: file; for a photo also altEn, altEs and consent ("1": the agency may use it, and no client is in it without their written consent).
  r.put(
    "/website/images/:slot",
    bodyLimit({ maxSize: SITE_PHOTO_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", "A photo must be 8 MB or smaller") }),
    async (c) => {
      const slot = c.req.param("slot");
      if (!isSlot(slot)) return fail(c, 404, "NOT_FOUND", "No image place with that name");
      const form = await c.req.parseBody().catch(() => null);
      const file = form?.file;
      if (!(file instanceof File) || file.size === 0) throw new Invalid("Choose an image to upload");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const facts = readImage(bytes);
      if (!facts) {
        throw new Invalid(isBrand(slot) ? "This file is not an image. Upload an SVG, PNG, WebP or JPEG." : "This file is not a photo. Upload a JPEG, PNG or WebP. A phone's HEIC photo can be saved as JPEG first.");
      }
      const problem = slotProblem(slot, facts, bytes.byteLength);
      if (problem) throw new Invalid(problem);
      let alt: { en: string; es: string } | null = null;
      if (!isBrand(slot)) {
        alt = { en: altText(form?.altEn, "in English"), es: altText(form?.altEs, "in Spanish") };
        if (form?.consent !== "1") throw new Invalid("Confirm you may use this photo, and that it shows no individual or you have their written consent");
      }

      const saved = await saveImage(slot, bytes, facts);

      const body = await inTenant(c, async (tx) => {
        const id = randomUUID();
        const blobKey = siteImageKey(c.var.tenantId, id);
        // The files first: a row never points at a file that is not there.
        await storage.put(blobKey, saved.main, saved.contentType);
        for (const s of saved.smaller) await storage.put(`${blobKey}/${s.width}`, s.bytes, saved.contentType);
        if (isBrand(slot)) await storage.put(`${blobKey}/email`, await emailPicture(saved.main, saved), "image/png");
        await tx.delete(siteImages).where(eq(siteImages.slot, slot));
        await tx.insert(siteImages).values({
          id,
          slot,
          blobKey,
          contentType: saved.contentType,
          sizeBytes: saved.main.byteLength,
          sha256: createHash("sha256").update(saved.main).digest("hex"),
          width: saved.width,
          height: saved.height,
          altEn: alt?.en ?? null,
          altEs: alt?.es ?? null,
          createdBy: c.var.userId,
        });
        await tx.insert(auditEvents).values(audit(c, "update", "site_image", id, null, { slot, uploaded: facts.contentType, sizeBytes: bytes.byteLength }));
        return imagesOf(tx);
      });
      return c.json({ images: body });
    },
  );

  r.delete("/website/images/:slot", async (c) => {
    const slot = c.req.param("slot");
    if (!isSlot(slot)) return fail(c, 404, "NOT_FOUND", "No image place with that name");
    const body = await inTenant(c, async (tx) => {
      const gone = await tx.delete(siteImages).where(eq(siteImages.slot, slot)).returning({ id: siteImages.id });
      if (gone[0]) await tx.insert(auditEvents).values(audit(c, "update", "site_image", gone[0].id, null, { slot, removed: true }));
      return imagesOf(tx);
    });
    return c.json({ images: body });
  });

  // WEB-09: show a person on the website, or change their public title and place. Active staff only.
  r.put("/website/team/:staffId", async (c) => {
    const staffId = c.req.param("staffId");
    if (!UUID.test(staffId)) return fail(c, 404, "NOT_FOUND", NO_PERSON);
    const input = parseWebsiteTeam(await c.req.json().catch(() => null));
    const team = await inTenant(c, async (tx) => {
      const [person] = await tx.select({ active: staff.active }).from(staff).where(eq(staff.id, staffId));
      if (!person) return null;
      if (!person.active) throw new Invalid("Only active staff can be shown on the website");
      const values = { titleEn: input.title.en, titleEs: input.title.es, position: input.position, updatedAt: new Date(), updatedBy: c.var.userId };
      await tx
        .insert(websiteTeam)
        .values({ staffId, ...values, createdBy: c.var.userId })
        .onConflictDoUpdate({ target: [websiteTeam.tenantId, websiteTeam.staffId], set: values });
      await tx.insert(auditEvents).values(audit(c, "update", "website_team", staffId, null, { position: input.position }));
      return teamOf(tx);
    });
    return team ? c.json({ team }) : fail(c, 404, "NOT_FOUND", NO_PERSON);
  });

  // WEB-09: take a person off the website, with their portrait.
  r.delete("/website/team/:staffId", async (c) => {
    const staffId = c.req.param("staffId");
    if (!UUID.test(staffId)) return fail(c, 404, "NOT_FOUND", NO_PERSON);
    const team = await inTenant(c, async (tx) => {
      const gone = await tx.delete(websiteTeam).where(eq(websiteTeam.staffId, staffId)).returning({ id: websiteTeam.id });
      if (!gone[0]) return null;
      await tx.delete(siteImages).where(and(eq(siteImages.slot, "portrait"), eq(siteImages.staffId, staffId)));
      await tx.insert(auditEvents).values(audit(c, "update", "website_team", staffId, null, { removed: true }));
      return teamOf(tx);
    });
    return team ? c.json({ team }) : fail(c, 404, "NOT_FOUND", "This person is not on the website");
  });

  // WEB-09: a person's portrait. Multipart: file, and consent ("1": the person agreed to show it with their name).
  r.put(
    "/website/team/:staffId/portrait",
    bodyLimit({ maxSize: SITE_PHOTO_MAX_BYTES + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", "A portrait must be 8 MB or smaller") }),
    async (c) => {
      const staffId = c.req.param("staffId");
      if (!UUID.test(staffId)) return fail(c, 404, "NOT_FOUND", NO_PERSON);
      const form = await c.req.parseBody().catch(() => null);
      const file = form?.file;
      if (!(file instanceof File) || file.size === 0) throw new Invalid("Choose a photo to upload");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const facts = readImage(bytes);
      if (!facts) throw new Invalid("This file is not a photo. Upload a JPEG, PNG or WebP. A phone's HEIC photo can be saved as JPEG first.");
      const problem = slotProblem("portrait", facts, bytes.byteLength);
      if (problem) throw new Invalid(problem);
      if (form?.consent !== "1") throw new Invalid("Confirm this person agreed to show their photo and name on the website");
      const saved = await saveImage("portrait", bytes, facts);

      const team = await inTenant(c, async (tx) => {
        const [shown] = await tx.select({ id: websiteTeam.id }).from(websiteTeam).where(eq(websiteTeam.staffId, staffId));
        if (!shown) return null;
        const id = randomUUID();
        const blobKey = siteImageKey(c.var.tenantId, id);
        await storage.put(blobKey, saved.main, saved.contentType);
        await tx.delete(siteImages).where(and(eq(siteImages.slot, "portrait"), eq(siteImages.staffId, staffId)));
        await tx.insert(siteImages).values({
          id,
          slot: "portrait",
          staffId,
          blobKey,
          contentType: saved.contentType,
          sizeBytes: saved.main.byteLength,
          sha256: createHash("sha256").update(saved.main).digest("hex"),
          width: saved.width,
          height: saved.height,
          createdBy: c.var.userId,
        });
        await tx.insert(auditEvents).values(audit(c, "update", "website_team", staffId, null, { portrait: true, uploaded: facts.contentType }));
        return teamOf(tx);
      });
      return team ? c.json({ team }) : fail(c, 404, "NOT_FOUND", "Add this person to the website first");
    },
  );

  return r;
}

const NO_PERSON = "No staff member with that ID";

/**
 * A brand image's PNG copy (EMAIL_BOX), for email and PDFs. Made and kept the
 * first time it is asked for when the image was uploaded before copies were kept.
 */
async function pngCopy(storage: StorageAdapter, row: { blobKey: string } & ImageFacts): Promise<{ bytes: Uint8Array } | null> {
  const key = `${row.blobKey}/email`;
  const kept = await storage.get(key);
  if (kept) return kept;
  const main = await storage.get(row.blobKey);
  if (!main) return null;
  const bytes = await emailPicture(main.bytes, row);
  await storage.put(key, bytes, "image/png");
  return { bytes };
}

/**
 * TEN-03, WEB-08: the agency's logo, icon and wordmark for a PDF it prints or
 * sends (the ones for light backgrounds, as paper is), as PNG bytes. None
 * uploaded: an empty object, and the PDF prints the agency's name.
 */
export async function documentArt(tx: Tx, storage: StorageAdapter, primary?: string): Promise<AgencyArt> {
  const rows = await tx
    .select({ slot: siteImages.slot, blobKey: siteImages.blobKey, contentType: siteImages.contentType, width: siteImages.width, height: siteImages.height })
    .from(siteImages)
    .where(inArray(siteImages.slot, ["logo", "icon", "wordmark"]));
  const art: AgencyArt = primary ? { primary } : {};
  for (const row of rows) {
    const file = await pngCopy(storage, row);
    if (file) art[row.slot as "logo" | "icon" | "wordmark"] = file.bytes;
  }
  return art;
}

/**
 * WEB-08: an image's bytes, for the public website, at a smaller width when
 * asked (?w=) and kept. Public by design; the address changes when it is
 * replaced, so it is cached for a year. A brand image's email copy (?as=email,
 * PLAT-10) is made the first time it is asked for when the image was uploaded
 * before email copies were kept.
 */
export async function sendSiteImage(c: Context<Env>, db: Db, storage: StorageAdapter, id: string, ask: { width: number | null; email: boolean }): Promise<Response> {
  const row = await withTenant(db, { tenantId: c.var.tenantId, userId: null, zone: zoneOf(c) }, async (tx) => {
    const [r] = await tx
      .select({ slot: siteImages.slot, blobKey: siteImages.blobKey, contentType: siteImages.contentType, width: siteImages.width, height: siteImages.height })
      .from(siteImages)
      .where(eq(siteImages.id, id));
    return r ?? null;
  });
  if (!row) return fail(c, 404, "NOT_FOUND", "No image with that ID");
  if (ask.email && !isBrand(row.slot)) return fail(c, 404, "NOT_FOUND", "Only a logo, icon or wordmark has an email copy");
  const smaller = ask.width !== null && row.width !== null && ask.width < row.width && sitePhotoWidths(row.width).includes(ask.width);
  const file = ask.email ? await pngCopy(storage, row) : await storage.get(smaller ? `${row.blobKey}/${ask.width}` : row.blobKey);
  if (!file) return fail(c, 404, "NOT_FOUND", "The image is missing from storage");
  return new Response(file.bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      "Content-Type": ask.email ? "image/png" : row.contentType,
      "Content-Length": String(file.bytes.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // A drawing opened on its own still runs nothing and loads nothing.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    },
  });
}
