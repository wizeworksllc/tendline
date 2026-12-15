// Local development only (TEN-11): made-up month-end storage sizes for the
// months before this one, so the console's Usage page shows a past month's
// files the way it will once the worker has run for months. Each month a
// little smaller going back, as an agency's files grow. An agency that has a
// past month recorded is left as it is.
import { sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { storedBytes } from "../storage.ts";
import { random } from "./random.ts";

const MONTHS_BACK = 6;

export async function seedStorage(tx: Tx, slug: string): Promise<number> {
  const [past] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.storage_snapshots where month < date_trunc('month', localtimestamp)::date`);
  if (past!.n) return 0;
  const r = random(`${slug}:storage`);
  // Today's size where files are stored; a made-up one where they are not.
  let bytes = (await storedBytes(tx)) || r.int(700_000, 1_200_000);
  for (let i = 1; i <= MONTHS_BACK; i += 1) {
    bytes = Math.round(bytes * (1 - r.int(5, 14) / 100));
    await tx.execute(sql`
      insert into app.storage_snapshots (month, bytes, taken_at)
      values ((date_trunc('month', localtimestamp) - make_interval(months => ${i}))::date, ${bytes},
              date_trunc('month', now()) - make_interval(months => ${i - 1}) - interval '7 minutes')`);
  }
  return MONTHS_BACK;
}
