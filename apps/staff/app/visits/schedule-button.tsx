import Link from "next/link";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { scheduleHref, type ScheduleStart } from "./schedule-link";

/** VISIT-01 (D-131): the Schedule visit button, a link to its form page. Only for those who schedule. */
export async function ScheduleVisitLink({ start }: { start: ScheduleStart }) {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.schedule) return null;
  return (
    <Link href={scheduleHref(start)} className="btn btn-primary">
      {t.visits.dialogs.schedule}
    </Link>
  );
}
