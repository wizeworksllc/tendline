// LMS-06 (D-118): sending a video. It goes in parts, a few at once, and a part that
// fails is sent again by itself. The upload lives here and not in a component, so the
// person can work on other pages of the app while it runs, and the toast on every page
// shows it. A reload, a closed tab or a sign-out ends it; the server keeps the parts that
// arrived, so choosing the same video again goes on from there (the fingerprint says
// it is the same file).
import { useSyncExternalStore } from "react";
import { COURSE_LIMITS, NOT_SAME_VIDEO, type ApiError, type Localized, type VideoUpload } from "@tendline/contracts";
import { askBeforeLeaving } from "../auth/leave-guard";
import { setUploading } from "../auth/uploading";

/** not_same: the video chosen to go on with is another file; `startOver` sends it from the beginning. */
export type UploadProblem = "not_a_video" | "failed" | "not_same";

/** What the toast and the lesson say about the upload. */
export interface UploadFor {
  courseId: string;
  lessonId: string;
  course: Localized;
  lesson: Localized;
}

export interface Upload extends UploadFor {
  sent: number;
  total: number;
  /** Bytes a second since it started; null until there is enough to say. */
  speed: number | null;
  /** A part failed and is being sent again. */
  slow: boolean;
  problem: UploadProblem | null;
}

const AT_ONCE = 3;
/** Seconds to wait before a part is sent again; the last one repeats. */
const WAITS = [1, 2, 4, 8, 15] as const;
const TRIES = 20;
/** A speed is not worth saying before this many seconds. */
const SETTLED = 4;

class Stopped extends Error {}
class NotAVideo extends Error {}
class NotSame extends Error {}
/** Sending the part again will not help. */
class Final extends Error {}

let uploads: ReadonlyMap<string, Upload> = new Map();
const running = new Map<string, AbortController>();
/** A video that is not the one the upload started with, kept until the person says to start over. */
const waiting = new Map<string, { draftBase: string; file: File }>();
const listeners = new Set<() => void>();
/** How an upload ended. refused: not a video, or not the same video; the lesson says which. */
export type UploadEnd = "arrived" | "stopped" | "cancelled" | "refused";
const endings = new Set<(u: Upload, how: UploadEnd) => void>();
const ended = (lessonId: string, how: UploadEnd) => {
  const u = uploads.get(lessonId);
  if (u) for (const tell of endings) tell(u, how);
};

/** Calls `tell` each time an upload in this tab ends. Returns the way to stop. */
export function onUploadEnd(tell: (u: Upload, how: UploadEnd) => void): () => void {
  endings.add(tell);
  return () => void endings.delete(tell);
}
let stopAsking: (() => void) | null = null;

/** How much has arrived, 0 to 99. */
export const percentOf = (u: Pick<Upload, "sent" | "total">): number => Math.min(99, Math.floor((u.sent / u.total) * 100));

/** The progress of every running upload together, for "Are you still there?". */
function sayProgress(): void {
  const going = [...uploads.values()].filter((u) => !u.problem);
  const total = going.reduce((a, u) => a + u.total, 0);
  setUploading(total ? percentOf({ sent: going.reduce((a, u) => a + u.sent, 0), total }) : null);
}

function put(id: string, next: Upload | null): void {
  const all = new Map(uploads);
  if (next) all.set(id, next);
  else all.delete(id);
  uploads = all;
  sayProgress();
  for (const tell of listeners) tell();
}
const patch = (id: string, change: Partial<Upload>) => {
  const now = uploads.get(id);
  if (now) put(id, { ...now, ...change });
};

/** The browser asks before a page with an upload on it is closed. */
function watchPage(): void {
  if (running.size && !stopAsking) stopAsking = askBeforeLeaving();
  if (!running.size && stopAsking) {
    stopAsking();
    stopAsking = null;
  }
}

const wait = (seconds: number, signal: AbortSignal) =>
  new Promise<void>((done, stop) => {
    const timer = setTimeout(done, seconds * 1000);
    signal.addEventListener("abort", () => (clearTimeout(timer), stop(new Stopped())), { once: true });
  });

/** SHA-256 of the video's first megabyte, in hex: the same file gives the same one. */
async function fingerprintOf(file: File): Promise<string> {
  const head = await file.slice(0, COURSE_LIMITS.fingerprintBytes).arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", head));
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Sends one part once. Resolves with the answer's status; 0 when there was no connection. */
function sendOnce(url: string, part: Blob, signal: AbortSignal, progress: (bytes: number) => void): Promise<number> {
  return new Promise((done, stop) => {
    const req = new XMLHttpRequest();
    const abort = () => req.abort();
    const end = (fn: () => void) => () => {
      signal.removeEventListener("abort", abort);
      fn();
    };
    req.open("POST", url);
    req.upload.onprogress = (e) => progress(Math.min(e.loaded, part.size));
    req.onload = end(() => done(req.status));
    req.onerror = end(() => done(0));
    req.onabort = end(() => stop(new Stopped()));
    signal.addEventListener("abort", abort, { once: true });
    const form = new FormData();
    form.set("file", part, "part");
    req.send(form);
  });
}

/** Sends one part until it arrives. */
async function sendPart(lessonId: string, url: string, part: Blob, first: boolean, signal: AbortSignal, progress: (bytes: number) => void): Promise<void> {
  for (let n = 0; n < TRIES; n++) {
    const status = await sendOnce(url, part, signal, progress);
    if (status >= 200 && status < 300) {
      progress(part.size);
      patch(lessonId, { slow: false });
      return;
    }
    if (first && status === 400) throw new NotAVideo();
    // Signed out, stopped somewhere else, or refused: the same part gets the same answer.
    if (status >= 400 && status < 500 && status !== 408 && status !== 429) throw new Final();
    progress(0);
    patch(lessonId, { slow: true });
    await wait(WAITS[Math.min(n, WAITS.length - 1)]!, signal);
  }
  throw new Final();
}

/** Starts or goes on with an upload: where the parts go, and the ones already there. */
async function ask(url: string, body: unknown, signal: AbortSignal): Promise<VideoUpload> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  if (res.status === 409 && ((await res.json().catch(() => null)) as ApiError | null)?.error.code === NOT_SAME_VIDEO) throw new NotSame();
  if (!res.ok) throw new Final();
  return (await res.json()) as VideoUpload;
}

async function send(draftBase: string, lessonId: string, file: File, up: VideoUpload, signal: AbortSignal): Promise<void> {
  const began = performance.now();
  const sizeOf = (n: number) => Math.min(up.partBytes, file.size - n * up.partBytes);
  const arrived = Array.from({ length: up.parts }, (_, n) => (up.received.includes(n + 1) ? sizeOf(n) : 0));
  const before = arrived.reduce((a, b) => a + b, 0);
  const progress = (n: number) => (bytes: number) => {
    arrived[n] = bytes;
    const sent = arrived.reduce((a, b) => a + b, 0);
    const seconds = (performance.now() - began) / 1000;
    patch(lessonId, { sent, speed: seconds > SETTLED ? (sent - before) / seconds : null });
  };
  patch(lessonId, { sent: before });
  const one = (n: number) => sendPart(lessonId, `${draftBase}/files/${up.id}/parts/${n + 1}`, file.slice(n * up.partBytes, (n + 1) * up.partBytes), n === 0, signal, progress(n));
  const left = arrived.flatMap((bytes, n) => (bytes ? [] : [n]));
  // The first part alone: it says whether the file is a video at all.
  if (left[0] === 0) await one(left.shift()!);
  const line = async () => {
    for (let n = left.shift(); n !== undefined; n = left.shift()) await one(n);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, line));
  const res = await fetch(`${draftBase}/files/${up.id}/finish`, { method: "POST", signal });
  if (!res.ok) throw new Final();
}

/** Tells the server the upload is over, so the lesson has the video it had before. */
export async function dropUpload(draftBase: string, fileId: string): Promise<boolean> {
  const res = await fetch(`${draftBase}/files/${fileId}`, { method: "DELETE" }).catch(() => null);
  return !!res?.ok;
}

/**
 * Sends a video for a lesson. `draftBase` is "/training/<course>/draft". With `goOn`, the
 * ID of the lesson's upload that stopped, it goes on with it when this is the same video.
 * Ends when it has arrived, failed or been stopped. A failure keeps what arrived.
 */
export async function startUpload(draftBase: string, about: UploadFor, file: File, goOn: string | null = null): Promise<void> {
  const { lessonId } = about;
  running.get(lessonId)?.abort();
  waiting.delete(lessonId);
  const stop = new AbortController();
  running.set(lessonId, stop);
  put(lessonId, { ...about, sent: 0, total: file.size, speed: null, slow: false, problem: null });
  watchPage();
  let up: VideoUpload | null = null;
  try {
    const fingerprint = await fingerprintOf(file);
    up = goOn
      ? await ask(`${draftBase}/files/${goOn}/resume`, { bytes: file.size, fingerprint }, stop.signal)
      : await ask(`${draftBase}/lessons/${lessonId}/video`, { bytes: file.size, consent: true, fingerprint }, stop.signal);
    await send(draftBase, lessonId, file, up, stop.signal);
    ended(lessonId, "arrived");
    put(lessonId, null);
  } catch (e) {
    const cancelled = stop.signal.aborted;
    stop.abort();
    // Another video took this one's place.
    if (running.get(lessonId) !== stop) return;
    // Cancelled, or not a video: nothing that arrived is worth keeping.
    if (up && (cancelled || e instanceof NotAVideo)) await dropUpload(draftBase, up.id);
    if (cancelled) {
      ended(lessonId, "cancelled");
      put(lessonId, null);
    } else {
      if (e instanceof NotSame) waiting.set(lessonId, { draftBase, file });
      ended(lessonId, e instanceof NotAVideo || e instanceof NotSame ? "refused" : "stopped");
      patch(lessonId, { problem: e instanceof NotAVideo ? "not_a_video" : e instanceof NotSame ? "not_same" : "failed" });
    }
  } finally {
    if (running.get(lessonId) === stop) running.delete(lessonId);
    watchPage();
  }
}

/** After "not the video you started with": sends that video from the beginning, in place of the one that stopped. */
export function startOver(lessonId: string): void {
  const kept = waiting.get(lessonId);
  const about = uploads.get(lessonId);
  if (kept && about) void startUpload(kept.draftBase, about, kept.file);
}

/** Stops an upload, or clears one that failed. */
export function stopUpload(lessonId: string): void {
  waiting.delete(lessonId);
  const stop = running.get(lessonId);
  if (stop) stop.abort();
  else put(lessonId, null);
}

const none: ReadonlyMap<string, Upload> = new Map();
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

/** Every upload running in this tab, by lesson. */
export const useUploads = (): ReadonlyMap<string, Upload> => useSyncExternalStore(subscribe, () => uploads, () => none);

/** Whole minutes left; 0 under one; null when nobody can say yet. */
export function minutesLeft(u: Pick<Upload, "sent" | "total" | "speed">): number | null {
  if (!u.speed) return null;
  const seconds = (u.total - u.sent) / u.speed;
  return seconds < 45 ? 0 : Math.max(1, Math.round(seconds / 60));
}
