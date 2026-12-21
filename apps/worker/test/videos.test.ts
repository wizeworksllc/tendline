// LMS-06, LMS-10: the worker makes course videos ready, and brings Tendline's courses
// to agencies. Real Postgres; the video program is a stand-in (its own tests are in
// packages/adapters/video).
import { copyFile, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { agencyCourses, claimVideo, importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { courseFileKey, memoryStorage, partKey } from "@tendline/adapter-storage";
import { fakeVideo } from "@tendline/adapter-video";
import type { CourseDoc } from "@tendline/contracts";
import { convertVideos, tidyCourses } from "../src/videos.ts";

let t: TestDatabase;
let tenantId: string;
let storage: ReturnType<typeof memoryStorage>;
let courseId: string;

const copies = fakeVideo(async () => ({ ok: true, bytes: 6, seconds: 90, width: 720, height: 1280 }), (from, to) => copyFile(from, to));
const doc: CourseDoc = { title: { en: "Safe rides" }, summary: {}, lessons: [] };
const inAgency = <T,>(fn: Parameters<typeof withTenant<T>>[2]) => withTenant(t.app.db, { tenantId }, fn);

/** A video whose parts have all arrived. */
async function arrived(parts: string[], stored = parts.length): Promise<{ id: string; key: string }> {
  const id = randomUUID();
  await inAgency(async (tx) => {
    const store = agencyCourses(tx, tenantId, null);
    await store.addFile(courseId, { id, kind: "video", state: "uploading", contentType: null, bytes: parts.join("").length, parts: parts.length, consent: true });
    await store.setState(id, "waiting");
  });
  const key = courseFileKey(tenantId, courseId, id);
  for (const [i, p] of parts.slice(0, stored).entries()) await storage.put(partKey(key, i + 1), new TextEncoder().encode(p), "application/octet-stream");
  return { id, key };
}
const stateOf = async (id: string) =>
  (await inAgency((tx) => tx.execute<{ state: string; error: string | null; seconds: number | null }>(sql`select state, error, seconds from app.course_files where id = ${id}`)))[0]!;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({ ownerUrl: t.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  courseId = randomUUID();
  await inAgency((tx) => agencyCourses(tx, tenantId, null).create(courseId, doc));
});
beforeEach(() => {
  storage = memoryStorage();
});
afterAll(async () => {
  await t?.drop();
});

describe("LMS-06 course videos", () => {
  it("LMS-06 joins the parts in order, stores the copy that plays, and deletes the parts", async () => {
    const v = await arrived(["one", "two"]);
    expect(await convertVideos(t.app.db, { storage, video: copies })).toEqual({ made: 1, refused: 0 });
    expect(new TextDecoder().decode((await storage.get(v.key))!.bytes)).toBe("onetwo");
    expect(storage.keys()).toEqual([v.key]);
    expect(await stateOf(v.id)).toMatchObject({ state: "ready", error: null, seconds: 90 });
    // Nothing waits any more.
    expect(await convertVideos(t.app.db, { storage, video: copies })).toEqual({ made: 0, refused: 0 });
  });

  it("LMS-06 says why a video was refused, and one with a part missing is broken", async () => {
    const words = await arrived(["not a video"]);
    const no = fakeVideo(async (from) => ({ ok: false, error: (await readFile(from, "utf8")).startsWith("not") ? "not_a_video" : "broken" }), copyFile);
    expect(await convertVideos(t.app.db, { storage, video: no })).toEqual({ made: 0, refused: 1 });
    expect(await stateOf(words.id)).toMatchObject({ state: "failed", error: "not_a_video" });
    const holed = await arrived(["one", "two"], 1);
    await convertVideos(t.app.db, { storage, video: copies });
    expect(await stateOf(holed.id)).toMatchObject({ state: "failed", error: "broken" });
    expect(storage.keys()).toEqual([]);
  });

  it("LMS-06 a video that stopped the worker is tried again, three times at most", async () => {
    const v = await arrived(["one"]);
    const stops = fakeVideo(async () => { throw new Error("stopped"); }, copyFile);
    for (let n = 1; n <= 3; n++) {
      await expect(convertVideos(t.app.db, { storage, video: stops })).rejects.toThrow("stopped");
      expect((await stateOf(v.id)).state).toBe("processing");
      // Held for a few minutes, in case the worker that has it is only slow.
      expect(await claimVideo(t.app.db, tenantId)).toBeNull();
      await inAgency((tx) => tx.execute(sql`update app.course_files set claimed_at = now() - interval '10 minutes' where id = ${v.id}`));
    }
    expect(await convertVideos(t.app.db, { storage, video: copies })).toEqual({ made: 0, refused: 1 });
    expect(await stateOf(v.id)).toMatchObject({ state: "failed", error: "broken" });
  });

  it("LMS-06 a video of Tendline's own course is made ready the same way", async () => {
    const [course, file] = [randomUUID(), randomUUID()];
    const key = courseFileKey(null, course, file);
    await t.owner.db.execute(sql`insert into platform.courses (id, draft) values (${course}, ${JSON.stringify(doc)}::jsonb)`);
    await t.owner.db.execute(sql`insert into platform.course_files (id, course_id, kind, state, size_bytes, blob_key, parts, received, consent_at) values (${file}, ${course}, 'video', 'waiting', 3, ${key}, 1, '{1}', now())`);
    await storage.put(partKey(key, 1), new TextEncoder().encode("one"), "application/octet-stream");
    expect(await convertVideos(t.app.db, { storage, video: copies })).toEqual({ made: 1, refused: 0 });
    expect((await t.owner.db.execute<{ state: string }>(sql`select state from platform.course_files where id = ${file}`))[0]!.state).toBe("ready");
  });

  it("LMS-06 LMS-10 a pass deletes files no course names, with their parts", async () => {
    const v = await arrived(["one"]);
    await convertVideos(t.app.db, { storage, video: copies });
    await inAgency(async (tx) => {
      await tx.execute(sql`update app.course_files set created_at = now() - interval '2 days' where id = ${v.id}`);
      await tx.execute(sql`update app.course_drafts set updated_at = now() - interval '2 days'`);
    });
    expect(await tidyCourses(t.app.db, storage)).toEqual({ people: 0, files: 1 });
    expect(storage.keys()).toEqual([]);
  });
});
