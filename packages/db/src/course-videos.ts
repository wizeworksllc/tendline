// LMS-06 (D-118): the worker's list of videos to make playable. A video is taken by
// one worker at a time, for an agency (app.course_files) or for a Tendline course
// (platform.course_files, through functions, as the worker is no operator). A worker
// that stops in the middle leaves its video to be taken again after STALE.
import { eq, sql } from "drizzle-orm";
import type { CourseFileError } from "@tendline/contracts";
import { filesOf } from "@tendline/domain";
import type { Db } from "./client.ts";
import { courseDrafts } from "./schema.ts";
import { withTenant } from "./tenant.ts";

const STALE = sql`interval '5 minutes'`;

export interface VideoJob {
  /** Null: a Tendline course's video. */
  tenantId: string | null;
  id: string;
  blobKey: string;
  parts: number;
  /** 1 the first time. */
  attempt: number;
}
export type VideoResult =
  | { ok: true; bytes: number; seconds: number; width: number | null; height: number | null }
  | { ok: false; error: CourseFileError };

type Claimed = { id: string; blob_key: string; parts: number; attempts: number };
const jobOf = (tenantId: string | null, r: Claimed | undefined): VideoJob | null =>
  r ? { tenantId, id: r.id, blobKey: r.blob_key, parts: r.parts, attempt: r.attempts } : null;

/** The next video that waits, taken for this worker. */
export async function claimVideo(db: Db, tenantId: string | null): Promise<VideoJob | null> {
  if (!tenantId) return jobOf(null, (await db.execute<Claimed>(sql`select * from platform.claim_course_video(${STALE})`))[0]);
  return withTenant(db, { tenantId }, async (tx) => {
    const [row] = await tx.execute<Claimed>(sql`
      update app.course_files f set state = 'processing', claimed_at = now(), attempts = f.attempts + 1
      where f.id = (
        select w.id from app.course_files w
        where w.kind = 'video' and (w.state = 'waiting' or (w.state = 'processing' and w.claimed_at < now() - ${STALE}))
        order by w.created_at limit 1 for update skip locked)
      returning f.id, f.blob_key, f.parts, f.attempts`);
    return jobOf(tenantId, row);
  });
}

/** Says the video is still being worked on, so no other worker takes it. */
export async function beatVideo(db: Db, job: VideoJob): Promise<void> {
  if (!job.tenantId) await db.execute(sql`select platform.course_video_beat(${job.id}::uuid)`);
  else await withTenant(db, { tenantId: job.tenantId }, (tx) => tx.execute(sql`update app.course_files set claimed_at = now() where id = ${job.id} and state = 'processing'`));
}

export async function finishVideo(db: Db, job: VideoJob, r: VideoResult): Promise<void> {
  const state = r.ok ? "ready" : "failed";
  const error = r.ok ? null : r.error;
  const [bytes, seconds, width, height] = r.ok ? [r.bytes, Math.round(r.seconds), r.width, r.height] : [null, null, null, null];
  if (!job.tenantId) {
    await db.execute(sql`select platform.course_video_done(${job.id}::uuid, ${state}, ${error}, ${bytes}::bigint, ${seconds}::int, ${width}::int, ${height}::int)`);
    return;
  }
  await withTenant(db, { tenantId: job.tenantId }, (tx) =>
    tx.execute(sql`
      update app.course_files set state = ${state}, error = ${error}, content_type = ${r.ok ? "video/mp4" : null}, size_bytes = coalesce(${bytes}::bigint, size_bytes),
        seconds = ${seconds}::int, width = ${width}::int, height = ${height}::int, claimed_at = null
      where id = ${job.id} and state = 'processing'`),
  );
}

/**
 * Takes files no course uses any more off the list, a day after they were sent, and
 * says which stored files to delete. An upload nobody finished within a day has
 * stopped. Null: Tendline's own courses.
 */
export async function clearUnusedCourseFiles(db: Db, tenantId: string | null): Promise<Array<{ blobKey: string; parts: number | null }>> {
  if (!tenantId) {
    await db.execute(sql`select platform.stop_stale_course_uploads()`);
    const rows = await db.execute<{ blob_key: string; parts: number | null }>(sql`select * from platform.drop_unused_course_files()`);
    return rows.map((r) => ({ blobKey: r.blob_key, parts: r.parts }));
  }
  return withTenant(db, { tenantId }, async (tx) => {
    await tx.execute(sql`update app.course_files set state = 'failed', error = 'stopped' where state = 'uploading' and touched_at < now() - interval '7 days'`);
    // Live and archived lessons both keep their files: progress and certificates point at them.
    const old = await tx.execute<{ id: string; course_id: string; blob_key: string; parts: number | null }>(sql`
      select f.id, f.course_id, f.blob_key, f.parts from app.course_files f
      where f.created_at < now() - interval '1 day' and f.state in ('ready', 'failed')
        and not exists (select 1 from app.course_lessons l
          where l.file_key = f.blob_key or f.blob_key in (select v from jsonb_each_text(l.caption_keys) x(k, v)) or f.blob_key in (select v from jsonb_each_text(l.media_keys) x(k, v)))
        and not exists (select 1 from app.course_drafts d where d.course_id = f.course_id and d.updated_at > now() - interval '1 day')`);
    const gone: Array<{ blobKey: string; parts: number | null }> = [];
    for (const f of old) {
      const [d] = await tx.select({ doc: courseDrafts.doc }).from(courseDrafts).where(eq(courseDrafts.courseId, f.course_id));
      if (d && filesOf(d.doc).has(f.id)) continue;
      await tx.execute(sql`delete from app.course_files where id = ${f.id}`);
      const [shared] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.course_files where blob_key = ${f.blob_key}`);
      if (!shared!.n) gone.push({ blobKey: f.blob_key, parts: f.parts });
    }
    return gone;
  });
}
