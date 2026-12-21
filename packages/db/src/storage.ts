// TEN-11: what an agency keeps in storage, and the record of it at each month's
// end (0105). Bytes only: never a file's name or whose it is.
import { sql } from "drizzle-orm";
import type { Tx } from "./client.ts";

/**
 * Every app table with a size_bytes column: stored files. Read from the catalog, so a new one counts
 * at once. A lesson's file is a row of course_files too (0179), and a copied course shares its files
 * with the first, so courses are counted by stored file. A Tendline course's files are not the agency's.
 */
let fileTables: string[] | null = null;
async function sizedTables(tx: Tx): Promise<string[]> {
  fileTables ??= (
    await tx.execute<{ t: string }>(sql`
      select table_name as t from information_schema.columns
      where table_schema = 'app' and column_name = 'size_bytes' and table_name not in ('course_lessons', 'course_files') order by table_name`)
  ).map((x) => x.t);
  return fileTables;
}

/** The bytes the agency in scope keeps now: photos, documents and signed PDFs. */
export async function storedBytes(tx: Tx): Promise<number> {
  const [lessons] = await tx.execute<{ n: string | null }>(sql`select sum(size_bytes)::text as n from (select distinct on (blob_key) size_bytes from app.course_files) f`);
  let bytes = Number(lessons?.n ?? 0);
  for (const t of await sizedTables(tx)) {
    const [s] = await tx.execute<{ n: string | null }>(sql`select sum(size_bytes)::text as n from ${sql.identifier("app")}.${sql.identifier(t)}`);
    bytes += Number(s?.n ?? 0);
  }
  return bytes;
}

/**
 * Writes this month's row for the agency in scope with what it keeps now. The
 * worker calls it every pass, so the month's last pass leaves its month-end
 * size. The month is the agency's own (withTenant sets its time zone), as the
 * Usage page's other counts read it. Returns the bytes written.
 */
export async function recordStorage(tx: Tx): Promise<number> {
  const bytes = await storedBytes(tx);
  await tx.execute(sql`
    insert into app.storage_snapshots (month, bytes) values (date_trunc('month', localtimestamp)::date, ${bytes})
    on conflict (tenant_id, month) do update set bytes = excluded.bytes, taken_at = now()`);
  return bytes;
}

/** The size recorded at the end of a month ("YYYY-MM"), or null when none was. */
export async function monthEndBytes(tx: Tx, month: string): Promise<number | null> {
  const [row] = await tx.execute<{ bytes: string }>(sql`select bytes::text from app.storage_snapshots where month = ${`${month}-01`}::date`);
  return row ? Number(row.bytes) : null;
}
