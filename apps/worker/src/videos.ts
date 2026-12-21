// LMS-06: videos people sent for their courses are made to play everywhere. One
// video at a time, taken from the list of an agency or of Tendline's own courses. The
// parts of the upload are joined on this computer's disk, converted, stored, then
// deleted. A video that stops the worker three times is given up on, so the person
// can send another. LMS-10: each pass also brings Tendline's courses to every agency.
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { finished } from "node:stream/promises";
import { sql } from "drizzle-orm";
import { beatVideo, claimVideo, clearUnusedCourseFiles, finishVideo, syncPlatformCourses, type Db, type VideoJob, type VideoResult } from "@tendline/db";
import { COURSE_LIMITS } from "@tendline/contracts";
import { partKey, type StorageAdapter } from "@tendline/adapter-storage";
import type { VideoAdapter } from "@tendline/adapter-video";

const TRIES = 3;
const BEAT_MS = 60_000;

export interface VideoOptions {
  storage: StorageAdapter;
  video: VideoAdapter;
}

const agenciesOf = async (db: Db) => [...(await db.execute<{ tenant_id: string }>(sql`select tenant_id from platform.working_tenants()`))].map((a) => a.tenant_id);

/** Joins the parts into one file. False when one is not there. */
async function joinParts(storage: StorageAdapter, job: VideoJob, path: string): Promise<boolean> {
  const out = createWriteStream(path);
  try {
    for (let n = 1; n <= job.parts; n++) {
      const part = await storage.open(partKey(job.blobKey, n));
      if (!part) return false;
      for await (const chunk of Readable.fromWeb(part as Parameters<typeof Readable.fromWeb>[0])) {
        if (!out.write(chunk)) await new Promise<void>((go) => out.once("drain", () => go()));
      }
    }
    return true;
  } finally {
    out.end();
    await finished(out);
  }
}

async function make(job: VideoJob, o: VideoOptions, dir: string): Promise<VideoResult> {
  const [from, to] = [join(dir, "in"), join(dir, "out.mp4")];
  if (!(await joinParts(o.storage, job, from))) return { ok: false, error: "broken" };
  const made = await o.video.convert(from, to, { maxSeconds: COURSE_LIMITS.minutes * 60 });
  if (made.ok) await o.storage.putFile(job.blobKey, to, "video/mp4");
  return made;
}

const removeParts = async (storage: StorageAdapter, blobKey: string, parts: number) => {
  for (let n = 1; n <= parts; n++) await storage.remove(partKey(blobKey, n));
};

async function convert(db: Db, o: VideoOptions, job: VideoJob): Promise<boolean> {
  if (job.attempt > TRIES) {
    await finishVideo(db, job, { ok: false, error: "broken" });
    await removeParts(o.storage, job.blobKey, job.parts);
    return false;
  }
  const dir = await mkdtemp(join(tmpdir(), "tendline-video-"));
  let lost: unknown = null;
  const beat = setInterval(() => {
    beatVideo(db, job).catch((e: unknown) => {
      lost = e;
    });
  }, BEAT_MS);
  try {
    const made = await make(job, o, dir);
    // The database answered late or not at all: another worker may have it by now.
    if (lost) throw lost;
    await finishVideo(db, job, made);
    await removeParts(o.storage, job.blobKey, job.parts);
    return made.ok;
  } finally {
    clearInterval(beat);
    await rm(dir, { recursive: true, force: true });
  }
}

/** Every video that waits, in turn: each agency's, then Tendline's own. */
export async function convertVideos(db: Db, o: VideoOptions): Promise<{ made: number; refused: number }> {
  const out = { made: 0, refused: 0 };
  for (const tenantId of [...(await agenciesOf(db)), null]) {
    for (let job = await claimVideo(db, tenantId); job; job = await claimVideo(db, tenantId)) {
      if (await convert(db, o, job)) out.made += 1;
      else out.refused += 1;
    }
  }
  return out;
}

/** LMS-10: every agency has the courses Tendline sends it, and each new person theirs. Files no course uses are deleted. */
export async function tidyCourses(db: Db, storage: StorageAdapter): Promise<{ people: number; files: number }> {
  const out = { people: 0, files: 0 };
  const agencies = await agenciesOf(db);
  for (const id of agencies) out.people += (await syncPlatformCourses(db, id)).people;
  for (const id of [...agencies, null]) {
    for (const f of await clearUnusedCourseFiles(db, id)) {
      await storage.remove(f.blobKey);
      await removeParts(storage, f.blobKey, f.parts ?? 0);
      out.files += 1;
    }
  }
  return out;
}
