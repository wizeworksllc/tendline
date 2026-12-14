import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { VisitStatus, VisitSummary } from "@tendline/contracts";
import { StateLabel, type Tone } from "@/components/state-label";
import { flagReason } from "@/lib/visits";
import { staffWords, type Lang, type Terms } from "@tendline/i18n";
import { getWords } from "@/lib/lang";

const TONE: Record<VisitStatus, Tone> = {
  scheduled: "muted",
  in_progress: "ok",
  submitted: "warning",
  approved: "ok",
  sent_back: "warning",
  billed: "ok",
  locked: "muted",
  cancelled: "muted",
  missed: "warning",
};

/** An approved visit, or one billed or locked after it was approved. */
const wasApproved = (s: VisitStatus) => s === "approved" || s === "billed" || s === "locked";

/** An approved visit that passed every check and approved itself: nobody is named. */
const autoApproved = (v: VisitSummary) => v.status === "approved" && !v.approvedBy;

/** The visit's one status badge. A booked visit whose time passed with no check-in is "Late", never "Scheduled" (VISIT-01). */
function statusOf(v: VisitSummary, w: ReturnType<typeof staffWords>["clients"]["visits"], terms: Terms): { text: string; tone: Tone } {
  if (v.late) return { text: w.late, tone: "warning" };
  return { text: autoApproved(v) ? w.autoApproved : terms.visitStatus[v.status], tone: TONE[v.status] };
}

/** What the checks found, in a few words: the first failed check, or that all passed. */
function checkText(v: VisitSummary, lang: Lang): string {
  const w = staffWords(lang).clients.visits;
  if (v.status === "cancelled" || v.status === "missed") return w.notHeld;
  if (!v.checkIn) return w.noCheckIn;
  const [first, ...rest] = v.flags;
  if (v.verification === "flagged" && first) return rest.length ? w.andMore(flagReason(first, lang), rest.length) : flagReason(first, lang);
  return v.checkOut ? w.allPassed : w.checkedIn;
}

/**
 * CLIENT-01: a client's visits, newest first. Times are when the consultant
 * checked in and out; a visit with no check-in shows its booked time. The
 * table stacks into blocks on a narrow screen.
 */
/** No length or units yet: a dash, as in every other table; a screen reader hears the word. */
function NoValue({ label }: { label: string }) {
  return (
    <span className="text-secondary">
      <span aria-hidden>—</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
export async function ClientVisitsTable({ visits, today, compact = false }: { visits: VisitSummary[]; today: string; compact?: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.clients.visits;
  return (
    <Card>
      {/* Compact on the Visits tab too: the same row height as Approvals and the other lists. */}
      <Table hover size="sm" stack="2xl">
        <thead>
          <tr>
            <th scope="col">{w.date}</th>
            <th scope="col">{w.consultant}</th>
            {!compact && <th scope="col" className="hidden @4xl:table-cell">{t.clients.field.service}</th>}
            <th scope="col">{w.length}</th>
            <th scope="col">{w.checks}</th>
            {!compact && <th scope="col" className="hidden @5xl:table-cell text-right">{w.units}</th>}
            <th scope="col">{t.clients.field.status}</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => {
            const from = v.checkIn ?? v.scheduledStart;
            const length = v.minutes;
            return (
              <tr key={v.id} className="row-link-host">
                <th scope="row" className="whitespace-nowrap">
                  <Link href={`/visits/${v.id}`} className="link link-hover row-link">
                    {from.day === today ? t.common.today : f.label(f.shortDay(from.day))}
                  </Link>
                  <div className="font-normal tabular-nums text-secondary">
                    {v.checkOut ? f.clockRange(from.time, v.checkOut.time) : f.clock(from.time)}
                  </div>
                </th>
                <td data-label={w.consultant} className="whitespace-nowrap">{v.staff.name}</td>
                {!compact && (
                  <td className="hidden whitespace-nowrap @4xl:table-cell">
                    {/* The short service name and where, on one line: "Crisis · Home". */}
                    {v.service.kind ? terms.service[v.service.kind] : v.service.name}
                    <span className="text-secondary"> · {terms.visitLocation[v.location]}</span>
                  </td>
                )}
                <td data-label={w.length} className="whitespace-nowrap tabular-nums">
                  {length !== null ? f.duration(length) : v.status === "in_progress" ? w.underWay : <NoValue label={w.noValue} />}
                </td>
                <td data-label={w.checks} className={v.verification === "flagged" ? "" : "text-secondary"}>{checkText(v, lang)}</td>
                {!compact && (
                  <td className="hidden whitespace-nowrap text-right tabular-nums @5xl:table-cell">
                    {v.units !== null ? f.units(v.units, v.service.unit) : <NoValue label={w.noValue} />}
                  </td>
                )}
                <td>
                  <div className="flex flex-col items-start gap-1">
                    {/* APPR-01: one status, never a badge and a line that say the same: an approved visit nobody approved is "Auto-approved". */}
                    <StateLabel {...statusOf(v, w, terms)} />
                    {/* APPR-02: who approved it last, on the full Visits tab. Overview keeps one line. */}
                    {!compact && v.approvedBy && <span className="text-sm text-secondary">{w.approvedBy(v.approvedBy.name)}</span>}
                    {!compact && !v.approvedBy && wasApproved(v.status) && v.status !== "approved" && (
                      <span className="text-sm text-secondary">{w.approvedOnItsOwn}</span>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
