import { getMyTime } from "@/app/time/data";
import { LogTimeDialog } from "@/app/time/dialogs";
import { getWords } from "@/lib/lang";

/** TIME-01: a person logs their own time only, so this shows on the reader's own record. */
export async function LogOwnTime() {
  const [mine, { t }] = await Promise.all([getMyTime(), getWords()]);
  if (!mine.kinds.length) return null;
  return <LogTimeDialog kinds={mine.kinds} clients={mine.clients} today={mine.today} label={t.office.records.staff.logTime} />;
}
