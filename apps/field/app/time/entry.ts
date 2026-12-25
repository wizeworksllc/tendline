import type { MyTime, TimeEntry } from "@tendline/contracts";
import { dayParam } from "@/lib/days";
import { read } from "@/lib/read";

/** One of the person's own entries of other work, and their week with it. `week`: a day of the week it is in. */
export async function myEntry(id: string, asked: string | undefined): Promise<{ mine: MyTime; week: string | null; entry: TimeEntry | null }> {
  const week = dayParam(asked) ?? null;
  const mine = await read<MyTime>(week ? `/me/time?week=${week}` : "/me/time");
  return { mine, week, entry: [...mine.week.entries, ...mine.sentBack, ...mine.items].find((e) => e.id === id) ?? null };
}
