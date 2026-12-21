// LMS-06, LMS-07 (D-117): the files of a training course. A video comes in parts, so
// a dropped connection costs one part; the worker then makes the copy people watch.
// A PDF, a picture or a captions file comes in one piece. What a file is comes from
// its bytes, never its name, and the name is not kept: it could name a client.
import type { StorageAdapter } from "@tendline/adapter-storage";
import type { CaptionLanguage } from "@tendline/contracts";
import type { LiveLesson } from "@tendline/domain";
import { Invalid } from "./parse.ts";

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

/** Does a file start like an MP4 or MOV (a box with a name of theirs) or a WebM? ffmpeg has the last word. */
export function looksLikeVideo(bytes: Uint8Array): boolean {
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true;
  return ["ftyp", "moov", "mdat", "wide", "free", "skip"].includes(ascii(bytes, 4, 8));
}

/** Captions as WebVTT, the form players read. An .srt file, the other common form, is changed into it. */
export function toVtt(raw: Uint8Array): Uint8Array {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  } catch {
    throw new Invalid("This captions file is not plain text. Export it again as .vtt or .srt");
  }
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!/\d\d:\d\d[.,]\d{3}\s*-->/.test(clean)) throw new Invalid("This file has no captions in it. Export it again as .vtt or .srt");
  const vtt = clean.startsWith("WEBVTT") ? clean : `WEBVTT\n\n${clean.replace(/(\d\d:\d\d),(\d{3})/g, "$1.$2")}`;
  return new TextEncoder().encode(`${vtt}\n`);
}

/** Is this the first part of a file (or the whole file)? A video asks for many parts; one view is audited once. */
export const firstPart = (range: string) => {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  return !m || m[1] === "0" || m[1] === "";
};

const SAFE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const extension = (contentType: string) => (contentType === "application/pdf" ? "pdf" : contentType.slice(contentType.indexOf("/") + 1));

/**
 * A stored video or PDF, sent as it is read, so a long video never sits in memory.
 * Video players ask for parts of the file (Range), which Safari needs to play at
 * all. Null when the file is missing.
 */
export async function streamFile(storage: StorageAdapter, file: { key: string; contentType: string; size: number; name: string }, rangeHeader: string): Promise<Response | null> {
  const headers: Record<string, string> = {
    ...SAFE,
    "Content-Type": file.contentType,
    "Accept-Ranges": "bytes",
    "Content-Disposition": `inline; filename="${file.name}.${extension(file.contentType)}"`,
  };
  const { size } = file;
  const range = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!range || !(range[1] || range[2])) {
    const body = await storage.open(file.key);
    return body && new Response(body, { headers: { ...headers, "Content-Length": String(size) } });
  }
  // "bytes=-500" is the last 500 bytes.
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
  const body = await storage.open(file.key, { start, end });
  return body && new Response(body, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
}

type Playable = Pick<LiveLesson, "position" | "fileKey" | "contentType" | "sizeBytes" | "captionKeys" | "mediaKeys">;

/** A lesson's video or PDF. Null for a written page, or when the file is missing. */
export async function lessonFileResponse(storage: StorageAdapter, l: Playable, range: string): Promise<Response | null> {
  if (!l.fileKey || !l.contentType || !l.sizeBytes) return null;
  return streamFile(storage, { key: l.fileKey, contentType: l.contentType, size: l.sizeBytes, name: `lesson-${l.position}` }, range);
}

async function smallFile(storage: StorageAdapter, key: string | undefined, headers: Record<string, string>): Promise<Response | null> {
  const file = key ? await storage.get(key) : null;
  return file && new Response(file.bytes as Uint8Array<ArrayBuffer>, { headers: { ...SAFE, ...headers } });
}

/** A lesson's captions in one language, or null when it has none. */
export const captionsResponse = (storage: StorageAdapter, l: Playable, lang: CaptionLanguage): Promise<Response | null> =>
  smallFile(storage, l.captionKeys[lang], { "Content-Type": "text/vtt; charset=utf-8" });

/** A picture of a written page. A stored picture never changes, so the reader's browser may keep it for a while. */
export const pictureResponse = (storage: StorageAdapter, l: Playable, mediaId: string): Promise<Response | null> =>
  smallFile(storage, l.mediaKeys[mediaId], { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600", "Content-Security-Policy": "sandbox; default-src 'none'" });
