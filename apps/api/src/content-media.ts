// CONTENT-05: pictures and PDFs in news and library items. An upload belongs to
// one item; an image or file block in a version names it. What a file is comes
// from its bytes, never its name. A picture is decoded and saved again as WebP,
// at most CONTENT_MEDIA_LIMITS.imageWidth wide, turned the way the camera says
// and with nothing else the camera kept (such as where it was taken). A file is
// a PDF only. The bytes are always sent through the API, after the reader's
// right to the item is checked; never from a storage link. The uploaded file's
// name is not kept: it could name a client. A download is called picture.webp
// or document.pdf, and the storage key holds IDs only.
import { createHash } from "node:crypto";
import sharp from "sharp";
import type { Context } from "hono";
import { sql } from "drizzle-orm";
import type { Tx } from "@tendline/db";
import type { StorageAdapter } from "@tendline/adapter-storage";
import { CONTENT_MEDIA_KINDS, CONTENT_MEDIA_LIMITS as L, SITE_PHOTO_MAX_PIXELS, type ContentBlock, type ContentInput, type ContentMedia, type ContentMediaKind } from "@tendline/contracts";
import { fail, UUID } from "./http.ts";
import { Invalid } from "./parse.ts";
import { readImage } from "./site-images.ts";

export type MediaRow = {
  id: string;
  item_id: string;
  kind: ContentMediaKind;
  name: string;
  content_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  blob_key: string;
};

export const mediaOut = (m: MediaRow): ContentMedia => ({
  id: m.id,
  kind: m.kind,
  name: m.name,
  contentType: m.content_type,
  bytes: m.size_bytes,
  width: m.width,
  height: m.height,
});

export const isMediaKind = (v: unknown): v is ContentMediaKind => (CONTENT_MEDIA_KINDS as readonly unknown[]).includes(v);

/** What is kept for an upload. Throws Invalid with what to do instead. */
export async function prepareMedia(kind: ContentMediaKind, file: File): Promise<{ bytes: Uint8Array; contentType: string; width: number | null; height: number | null; name: string; sha256: string }> {
  const raw = new Uint8Array(await file.arrayBuffer());
  if (kind === "file") {
    if (raw.byteLength > L.fileBytes) throw new Invalid("A file must be 20 MB or smaller");
    const pdf = [0x25, 0x50, 0x44, 0x46, 0x2d].every((b, k) => raw[k] === b); // %PDF-
    if (!pdf) throw new Invalid("This file is not a PDF. Save it as a PDF, and upload it again.");
    return { bytes: raw, contentType: "application/pdf", width: null, height: null, name: "document.pdf", sha256: createHash("sha256").update(raw).digest("hex") };
  }
  if (raw.byteLength > L.imageBytes) throw new Invalid("A picture must be 8 MB or smaller");
  const facts = readImage(raw);
  if (!facts || facts.contentType === "image/svg+xml") throw new Invalid("This file is not a picture. Upload a JPEG, PNG or WebP. A phone's HEIC photo can be saved as JPEG first.");
  if ((facts.width ?? 0) * (facts.height ?? 0) > SITE_PHOTO_MAX_PIXELS) throw new Invalid("This picture is too large. Save it at 6000 pixels wide or smaller, and upload it again.");
  try {
    const { data, info } = await sharp(raw, { limitInputPixels: SITE_PHOTO_MAX_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: L.imageWidth, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    const bytes = new Uint8Array(data);
    return { bytes, contentType: "image/webp", width: info.width, height: info.height, name: "picture.webp", sha256: createHash("sha256").update(bytes).digest("hex") };
  } catch {
    throw new Invalid("This picture could not be read. Save it again as a JPEG or PNG, and upload it again.");
  }
}

/** One upload of one item, or null. Row-level security decides whether the reader sees it at all. */
export async function mediaOf(tx: Tx, itemId: string, mediaId: string): Promise<MediaRow | null> {
  if (!UUID.test(itemId) || !UUID.test(mediaId)) return null;
  const [m] = await tx.execute<MediaRow>(
    sql`select id, item_id, kind, name, content_type, size_bytes, width, height, blob_key from app.content_media where id = ${mediaId} and item_id = ${itemId}`,
  );
  return m ?? null;
}

const mediaBlocks = (input: ContentInput) =>
  [...input.body.en, ...(input.body.es ?? [])].filter((b): b is Extract<ContentBlock, { kind: "image" | "file" }> => b.kind === "image" || b.kind === "file");

/**
 * The input with each image and file block's stored facts filled in: a
 * picture's size, a file's name and size. Every block must name an upload of
 * this item, of its own kind. A new item has no uploads yet.
 */
export async function attachMedia(tx: Tx, itemId: string | null, input: ContentInput): Promise<ContentInput> {
  const blocks = mediaBlocks(input);
  if (!blocks.length) return input;
  if (!itemId) throw new Invalid("Save the item before you add a picture or a file");
  const ids = [...new Set(blocks.map((b) => b.mediaId))];
  const rows = await tx.execute<MediaRow>(
    sql`select id, item_id, kind, name, content_type, size_bytes, width, height, blob_key from app.content_media
      where item_id = ${itemId} and id in (${sql.join(ids.map((x) => sql`${x}::uuid`), sql`, `)})`,
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const fill = (list: ContentBlock[]): ContentBlock[] =>
    list.map((b) => {
      if (b.kind !== "image" && b.kind !== "file") return b;
      const m = byId.get(b.mediaId);
      if (!m || m.kind !== b.kind) throw new Invalid(`A ${b.kind === "image" ? "picture" : "file"} in the text was not uploaded to this item. Upload it again`);
      return b.kind === "image" ? { ...b, width: m.width!, height: m.height! } : { ...b, name: m.name, bytes: m.size_bytes };
    });
  return { ...input, body: { en: fill(input.body.en), es: input.body.es ? fill(input.body.es) : null } };
}

/**
 * Sends an upload's bytes. cache: "private" for staff and the portal, "public"
 * for the website. A PDF opens in the browser; ?download=1 saves it.
 */
export async function sendMedia(c: Context, storage: StorageAdapter, m: MediaRow, cache: "private" | "public"): Promise<Response> {
  const file = await storage.get(m.blob_key);
  if (!file) return fail(c, 404, "NOT_FOUND", "The file is missing from storage");
  const download = c.req.query("download") === "1";
  return new Response(file.bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      "Content-Type": m.content_type,
      "Content-Length": String(file.bytes.byteLength),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(m.name)}`,
      // An upload never changes, so a reader may keep it for a while.
      "Cache-Control": `${cache}, max-age=3600`,
      // Only WebP pictures and PDFs are stored (read from the bytes), and the browser may not guess otherwise.
      "X-Content-Type-Options": "nosniff",
      // Opened straight from the API, a file can never run script or reach anything else.
      // style-src keeps the browser's own PDF viewer working inline.
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
