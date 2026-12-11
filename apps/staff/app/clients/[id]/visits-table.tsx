import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { VisitStatus, VisitSummary } from "@tendline/contracts";
import { StateLabel, type Tone } from "@/components/state-label";
import { clock, duration, flagReason, shortWeekday, unitsText } from "@/lib/visits";
import type { Lang } from "@tendline/i18n";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";

const TONE: Record<VisitStatus, Tone> = {
  scheduled: "muted",
  in_progress: "ok",
  submitted: "warning",
  approved: "ok",
  sent_back: "warning",
  billed: "ok",
  locked: "muted",
  cancelled: "muted",
};

/** What the checks found, in a few words: the first failed check, or that all passed. */
function checkText(v: VisitSummary, lang: Lang): string {
  if (v.status === "cancelled") return "Not held";
  if (!v.checkIn) return "No check-in";
  const [first, ...rest] = v.flags;
  if (v.verification === "flagged" && first) return rest.length ? `${flagReason(first, lang)}, and ${rest.length} more` : flagReason(first, lang);
  return v.checkOut ? "Every check passed" : "Checked in";
}

/**
 * CLIENT-01: a client's visits, newest first. Times are when the consultant
 * checked in and out; a visit with no check-in shows its booked time. The
 * table stacks into blocks on a narrow screen.
 */
export async function ClientVisitsTable({ visits, today, compact = false }: { visits: VisitSummary[]; today: string; compact?: boolean }) {
  const { lang } = await getWords();
  return (
    <Card>
      <Table hover stack="2xl">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Consultant</th>
            {!compact && <th scope="col" className="hidden @4xl:table-cell">Service</th>}
            <th scope="col">Length</th>
            <th scope="col">Checks</th>
            {!compact && <th scope="col" className="hidden @5xl:table-cell text-right">Units</th>}
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => {
            const from = v.checkIn ?? v.scheduledStart;
            const length = v.minutes;
            return (
              <tr key={v.id}>
                <th scope="row" className="whitespace-nowrap">
                  <Link href={`/visits/${v.id}`} className="link link-hover">
                    {from.day === today ? "Today" : shortWeekday(from.day)}
                  </Link>
                  <div className="font-normal tabular-nums text-secondary">
                    {clock(from.time)}
                    {v.checkOut && `–${clock(v.checkOut.time)}`}
                  </div>
                </th>
                <td data-label="Consultant">{v.staff.name}</td>
                {!compact && (
                  <td className="hidden @4xl:table-cell">
                    <div className="flex flex-col gap-0.5">
                      <span>{v.service.kind ? words.service[v.service.kind] : v.service.name}</span>
                      <span className="text-secondary">{words.visitLocation[v.location]}</span>
                    </div>
                  </td>
                )}
                <td data-label="Length" className="whitespace-nowrap tabular-nums">
                  {length !== null ? duration(length) : v.status === "in_progress" ? "Under way" : <span className="text-secondary">None</span>}
                </td>
                <td data-label="Checks" className={v.verification === "flagged" ? "" : "text-secondary"}>{checkText(v, lang)}</td>
                {!compact && (
                  <td className="hidden whitespace-nowrap text-right tabular-nums @5xl:table-cell">
                    {v.units !== null ? unitsText(v.units, v.service.unit) : <span className="text-secondary">None</span>}
                  </td>
                )}
                <td>
                  <StateLabel text={words.visitStatus[v.status]} tone={TONE[v.status]} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
