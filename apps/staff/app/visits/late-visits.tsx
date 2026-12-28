import type { VisitSummary } from "@tendline/contracts";
import { PageAlerts } from "@tendline/ui/alerts";
import { clientInitials, fullName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { shiftDay } from "@/lib/visits";
import { rangeVisits } from "./data";

/** VISIT-01, D-158: booked visits whose time passed with no check-in, in the pill, whatever the page shows. The List says it in its own pill too. */
export async function LateVisits({ today, fullNames }: { today: string; fullNames: boolean }) {
  const [found, { t: words, f }] = await Promise.all([rangeVisits({ from: shiftDay(today, -30), to: today, view: "attention", size: "100" }), getWords()]);
  const late = "error" in found ? [] : found.items.filter((v: VisitSummary) => v.late);
  const t = words.visits.list;
  return (
    <PageAlerts
      name="visits"
      groups={[
        {
          key: "late",
          title: t.lateTitle(late.length),
          short: t.lateShort(late.length),
          text: t.lateText,
          tone: "warning",
          ids: late.map((v) => v.id),
          items: late.slice(0, 10).map((v) => ({
            id: v.id,
            title: fullNames ? fullName(v.client) : clientInitials(v.client),
            text: `${f.label(f.shortDay(v.scheduledStart.day))}, ${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}`,
            aside: v.staff.name,
            facts: [
              { label: words.visits.table.service, value: v.service.name },
              { label: words.visits.table.checkedIn, value: words.visits.table.notYet, warn: true },
              ...(v.staff.phone ? [{ label: v.staff.name, value: v.staff.phone }] : []),
            ],
            act: { label: words.shared.index.open, href: `/visits/${v.id}` },
          })),
          list: { href: "/visits/list?view=booked&month=all", label: t.lateList },
          over: true,
        },
      ]}
    />
  );
}
