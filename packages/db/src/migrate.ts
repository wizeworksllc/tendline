import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import postgres from "postgres";

export const MIGRATIONS_DIR = fileURLToPath(new URL("../migrations/", import.meta.url));

/**
 * Applies ../migrations/*.sql in name order, each in its own transaction, as
 * the OWNER role. An applied file whose contents changed is an error: write a
 * new migration instead of editing an old one.
 */
export async function migrate(ownerUrl: string, dir = MIGRATIONS_DIR): Promise<string[]> {
  const sql = postgres(ownerUrl, { max: 1, onnotice: () => {} });
  const applied: string[] = [];
  try {
    await sql`select pg_advisory_lock(hashtext('tendline.migrate'))`;
    await sql`create table if not exists public.schema_migrations (
      name text primary key, checksum text not null, applied_at timestamptz not null default now())`;
    const done = new Map(
      (await sql<{ name: string; checksum: string }[]>`select name, checksum from public.schema_migrations`).map(
        (r) => [r.name, r.checksum],
      ),
    );
    const files = (await readdir(dir)).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
    for (const file of files) {
      const text = await readFile(join(dir, file), "utf8");
      // Over the text with LF line endings, so a checkout with CRLF endings is the same migration.
      const checksum = createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");
      const previous = done.get(file);
      if (previous) {
        if (previous !== checksum) throw new Error(`migration ${file} changed after it was applied`);
        continue;
      }
      await sql.begin(async (tx) => {
        await tx.unsafe(text);
        await tx`insert into public.schema_migrations (name, checksum) values (${file}, ${checksum})`;
      });
      applied.push(file);
    }
  } finally {
    await sql`select pg_advisory_unlock(hashtext('tendline.migrate'))`.catch(() => {});
    await sql.end({ timeout: 5 });
  }
  return applied;
}
