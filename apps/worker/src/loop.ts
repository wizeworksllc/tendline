// The worker process (D-31): one pass over every agency every 15 minutes, and
// one at start. A pass that fails is reported and the next one tries again;
// every job is safe to run twice. Calendar sync (CAL-03) has its own pass every
// 2 minutes, so a changed or cancelled visit reaches a calendar within a few.
// Course videos (LMS-06) are looked for every 10 seconds, as a person waits for theirs.
import { connect, placementFromEnv, usePlacement } from "@tendline/db";
import { emailFromEnv } from "@tendline/adapter-email";
import { calendarFromEnv } from "@tendline/adapter-calendar";
import { storageFromEnv } from "@tendline/adapter-storage";
import { ffmpegVideo } from "@tendline/adapter-video";
import { loadReleases } from "@tendline/releases";
import { NOTES_DIR } from "@tendline/releases/dir";
import { recordError, withSpan } from "@tendline/telemetry";
import { releasesToEmail } from "./release-emails.ts";
import { runOnce } from "./run.ts";
import { syncCalendars } from "./calendar.ts";
import { convertVideos, tidyCourses } from "./videos.ts";

const PASS_MINUTES = 15;
const CALENDAR_MINUTES = 2;
const VIDEO_SECONDS = 10;

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const { db } = connect(url);
// TEN-09: each agency's data in its own place; dedicated databases from TENANT_DATABASE_URL_<REF>.
usePlacement(db, placementFromEnv(db));
const opts = { email: emailFromEnv(process.env), releases: releasesToEmail(process.env.TENDLINE_ENV, loadReleases(NOTES_DIR).released), staffOrigin: process.env.STAFF_APP_ORIGIN ?? "https://{host}", fieldOrigin: process.env.FIELD_APP_ORIGIN ?? "https://{host}", portalOrigin: process.env.PORTAL_ORIGIN ?? "https://{host}" };

const storage = storageFromEnv(process.env);

async function pass() {
  try {
    // PLAT-11: one trace per pass; a failure marks it and is counted.
    const results = await withSpan("worker pass", () => runOnce(db, opts));
    // Counts and agency slugs only: never a person or a client.
    for (const r of results) process.stdout.write(`worker ${r.slug}: ${r.ran ? `${r.notices} notices, ${r.emails} emails` : "skipped, another worker has it"}\n`);
    const courses = await withSpan("worker courses pass", () => tidyCourses(db, storage));
    if (courses.people || courses.files) process.stdout.write(`worker courses: ${courses.people} given, ${courses.files} files deleted\n`);
  } catch (error) {
    // The type only: a failed query's message carries its values, which can be client data.
    process.stderr.write(`worker pass failed: ${error instanceof Error ? error.name : typeof error}\n`);
  }
}

await pass();
setInterval(() => void pass(), PASS_MINUTES * 60_000);

// CAL-03: without a calendar provider there is nothing to send.
const calendar = calendarFromEnv(process.env);
let calendarRunning = false;
async function calendarPass() {
  if (!calendar || calendarRunning) return;
  calendarRunning = true;
  try {
    const results = await withSpan("worker calendar pass", () => syncCalendars(db, { calendar, staffOrigin: opts.staffOrigin, fieldOrigin: opts.fieldOrigin }));
    // Counts and agency slugs only.
    for (const r of results) process.stdout.write(`worker calendars ${r.slug}: ${r.synced} synced, ${r.removed} removed, ${r.refused} refused\n`);
  } catch (error) {
    process.stderr.write(`worker calendar pass failed: ${error instanceof Error ? error.name : typeof error}\n`);
  } finally {
    calendarRunning = false;
  }
}

await calendarPass();
setInterval(() => void calendarPass(), CALENDAR_MINUTES * 60_000);

// LMS-06: one video at a time; a long one holds up only the next videos, not the notices.
const video = ffmpegVideo();
async function videoPass() {
  try {
    const done = await convertVideos(db, { storage, video });
    if (done.made || done.refused) process.stdout.write(`worker videos: ${done.made} made, ${done.refused} refused\n`);
  } catch (error) {
    recordError(error, "worker videos");
    process.stderr.write(`worker videos failed: ${error instanceof Error ? error.name : typeof error}\n`);
  } finally {
    setTimeout(() => void videoPass(), VIDEO_SECONDS * 1000);
  }
}
void videoPass();
