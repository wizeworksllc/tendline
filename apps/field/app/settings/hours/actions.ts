"use server";

import { revalidatePath } from "next/cache";
import { hoursWords } from "@tendline/i18n";
import { readWeek } from "@tendline/ui/week-lines";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

/** SCHED-03: save the whole week of hours this person can work. */
export async function saveMyHours(_prev: { ok?: boolean; error?: string } | null, form: FormData): Promise<{ ok?: boolean; error?: string } | null> {
  const res = await api("/me/availability", { method: "PUT", body: JSON.stringify({ windows: readWeek(form, false) }) });
  if (res.ok) {
    revalidatePath("/settings", "layout");
    return { ok: true };
  }
  const { lang } = await getWords();
  return { error: hoursWords(lang).staff.failed };
}
