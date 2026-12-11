// pnpm --filter @tendline/db load-course <tenant-slug> <course-key> <folder>
// LMS-04: loads or updates one training course from a folder of files.
// Loading the same folder again updates the course in place.
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import { storageFromEnv } from "@tendline/adapter-storage";
import { connect } from "./client.ts";
import { CourseError, loadCourse } from "./courses.ts";
import { tenants } from "./schema.ts";
import { withTenant } from "./tenant.ts";

const [slug, key, folder] = process.argv.slice(2);
const url = process.env.DATABASE_OWNER_URL;
if (!slug || !key || !folder) {
  process.stderr.write("usage: load-course <tenant-slug> <course-key> <folder>\n");
  process.exit(1);
}
if (!url) {
  process.stderr.write("DATABASE_OWNER_URL is not set\n");
  process.exit(1);
}
if (!process.env.STORAGE_DRIVER) {
  process.stderr.write("STORAGE_DRIVER is not set, so there is nowhere to put the lesson files\n");
  process.exit(1);
}
const storage = storageFromEnv(process.env);
const { db, close } = connect(url);
try {
  const [tenant] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, slug));
  if (!tenant) throw new CourseError(`no tenant "${slug}"`);
  const r = await withTenant(db, { tenantId: tenant.id }, (tx) => loadCourse(tx, tenant.id, key, resolve(folder), (k, b, t) => storage.put(k, b, t)));
  process.stdout.write(`  ${slug}: course "${key}" has ${r.lessons} lessons${r.archived ? `, ${r.archived} archived` : ""}\n`);
} catch (e) {
  if (!(e instanceof CourseError)) throw e;
  process.stderr.write(`${e.message}\n`);
  process.exitCode = 1;
} finally {
  await close();
}
