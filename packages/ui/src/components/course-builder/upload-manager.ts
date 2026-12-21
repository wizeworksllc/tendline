// LMS-06 (D-117): sending a video. It goes in parts, a few at once, and a part that
// fails is sent again by itself. The upload lives here and not in a component, so the
// person can work on other pages of the app while it runs. A reload or a closed tab ends it.
import { useSyncExternalStore } from "react";
import type { VideoUpload } from "@tendline/contracts";
import { askBeforeLeaving } from "../auth/leave-guard";

export type UploadProblem = "not_a_video" | "failed";

export interface Upload {
  lessonId: string;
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
/** Sending the part again will not help. */
class Final extends Error {}

let uploads: ReadonlyMap<string, Upload> = new Map();
const running = new Map<string, AbortController>();
const listeners = new Set<() => void>();
let stopAsking: (() => void) | null = null;

function put(id: string, next: Upload | null): void {
  const all = new Map(uploads);
  if (next) all.set(id, next);
  else all.delete(id);
  uploads = all;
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

async function begin(url: string, bytes: number, signal: AbortSignal): Promise<VideoUpload> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ bytes, consent: true }), signal });
  if (!res.ok) throw new Final();
  return (await res.json()) as VideoUpload;
}

async function send(draftBase: string, lessonId: string, file: File, up: VideoUpload, signal: AbortSignal): Promise<void> {
  const began = performance.now();
  const arrived = new Array<number>(up.parts).fill(0);
  const progress = (n: number) => (bytes: number) => {
    arrived[n] = bytes;
    const sent = arrived.reduce((a, b) => a + b, 0);
    const seconds = (performance.now() - began) / 1000;
    patch(lessonId, { sent, speed: seconds > SETTLED ? sent / seconds : null });
  };
  const one = (n: number) => sendPart(lessonId, `${draftBase}/files/${up.id}/parts/${n + 1}`, file.slice(n * up.partBytes, (n + 1) * up.partBytes), n === 0, signal, progress(n));
  // The first part alone: it says whether the file is a video at all.
  await one(0);
  let next = 1;
  const line = async () => {
    while (next < up.parts) await one(next++);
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

/** Starts sending a video for a lesson. `draftBase` is "/training/<course>/draft". Ends when it has arrived, failed or been stopped. */
export async function startUpload(draftBase: string, lessonId: string, file: File): Promise<void> {
  running.get(lessonId)?.abort();
  const stop = new AbortController();
  running.set(lessonId, stop);
  put(lessonId, { lessonId, sent: 0, total: file.size, speed: null, slow: false, problem: null });
  watchPage();
  let up: VideoUpload | null = null;
  try {
    up = await begin(`${draftBase}/lessons/${lessonId}/video`, file.size, stop.signal);
    await send(draftBase, lessonId, file, up, stop.signal);
    put(lessonId, null);
  } catch (e) {
    const cancelled = stop.signal.aborted;
    stop.abort();
    if (up) await dropUpload(draftBase, up.id);
    // Another video took this one's place.
    if (running.get(lessonId) !== stop) return;
    // Anything that stops an upload ends here: the person sees why, and can choose the file again.
    if (cancelled) put(lessonId, null);
    else patch(lessonId, { problem: e instanceof NotAVideo ? "not_a_video" : "failed" });
  } finally {
    if (running.get(lessonId) === stop) running.delete(lessonId);
    watchPage();
  }
}

/** Stops an upload, or clears one that failed. */
export function stopUpload(lessonId: string): void {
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
