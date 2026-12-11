import Link from "next/link";
import { Breadcrumb, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import type { ReferralsReport, ReportReferral } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { monthLabel } from "@/lib/billing";
import { formatShortDay } from "@/lib/format";
import { minutesText, percent, reportHref } from "@/lib/reports";
import { getWords } from "@/lib/lang";
import { clock } from "@/lib/visits";
import { words } from "@/lib/words";
import { ReportHeader } from "../report-header";

/** Where a referral opens on the referrals page: the view its status falls under. */
const open = (x: ReportReferral) => {
  const view = x.status === "new" || x.status === "contacted" ? null : x.status;
  return `/referrals?${new URLSearchParams([...(view ? [["view", view]] : []), ["referral", x.id]])}`;
};

/** REF-05: how fast referrals got an answer, month by month, and the referrals behind each month. */
export async function ReferralsView({ r, query }: { r: ReferralsReport; query: Record<string, string> }) {
  const { lang } = await getWords();
  const current = r.today.slice(0, 7);
  const monthHref = (m: string) => reportHref("referrals", { month: m });
  return (
    <>
      <ReportHeader name="referrals" exportQuery={query} />

      {r.month && (
        <Breadcrumb>
          <li><Link href={reportHref("referrals")}>All months</Link></li>
          <li><span aria-current="page">{monthLabel(r.month)}</span></li>
        </Breadcrumb>
      )}

      <Card className="@container">
        <Table stack="lg">
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col" className="text-end">Received</th>
              <th scope="col" className="text-end">Answered on time</th>
              <th scope="col" className="text-end">Late</th>
              <th scope="col" className="text-end">Average answer</th>
              <th scope="col" className="hidden text-end @3xl:table-cell">Accepted</th>
              <th scope="col" className="hidden text-end @3xl:table-cell">Waitlisted</th>
              <th scope="col" className="hidden text-end @3xl:table-cell">Declined</th>
            </tr>
          </thead>
          <tbody>
            {r.months.map((m) => (
              <tr key={m.month} aria-current={m.month === r.month ? "true" : undefined} className={m.month === r.month ? "bg-base-200" : undefined}>
                <th scope="row">
                  {m.received ? (
                    <Link href={monthHref(m.month)} className="link link-hover font-semibold">{monthLabel(m.month)}</Link>
                  ) : (
                    <span className="font-semibold">{monthLabel(m.month)}</span>
                  )}
                  {m.month === current && <span className="block text-sm font-normal text-secondary">To date</span>}
                </th>
                <td data-label="Received" className="text-end tabular-nums">{m.received}</td>
                <td data-label="Answered on time" className="text-end tabular-nums">
                  {percent(m.onTime, m.onTime + m.late)}
                  {m.onTime + m.late > 0 && <span className="text-secondary"> of {m.onTime + m.late}</span>}
                </td>
                <td data-label="Late" className={`text-end tabular-nums ${m.late ? "font-semibold text-error" : ""}`}>{m.late}</td>
                <td data-label="Average answer" className="text-end tabular-nums">{m.averageMinutes === null ? "–" : minutesText(m.averageMinutes, lang)}</td>
                <td data-label="Accepted" className="hidden text-end tabular-nums @3xl:table-cell">{m.accepted}</td>
                <td data-label="Waitlisted" className="hidden text-end tabular-nums @3xl:table-cell">{m.waitlisted}</td>
                <td data-label="Declined" className="hidden text-end tabular-nums @3xl:table-cell">{m.declined}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <p className="-mt-2 text-sm text-secondary">
        On time means the first answer came before the clock ran out (REF-04). Referrals still inside their clock are not counted yet. Open a month to see its referrals.
      </p>

      {r.month && (
        <Card className="@container">
          <CardBody className="pb-0">
            <Heading level={3} size={5}>Referrals received in {monthLabel(r.month)} ({r.referrals.length})</Heading>
          </CardBody>
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Received</th>
                <th scope="col">Referral</th>
                <th scope="col">First answer</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {r.referrals.map((x) => (
                <tr key={x.id}>
                  <th scope="row" className="font-normal">
                    <Link href={open(x)} className="link link-hover font-semibold">{formatShortDay(x.receivedAt.day)}</Link>
                    <span className="block text-sm text-secondary">{clock(x.receivedAt.time)}</span>
                  </th>
                  <td data-label="Referral">
                    {x.initials} <span className="text-secondary">· {x.center}</span>
                  </td>
                  <td data-label="First answer">
                    {x.minutes !== null ? (
                      <StateLabel text={`${minutesText(x.minutes, lang)}${x.onTime ? "" : ", late"}`} tone={x.onTime ? "ok" : "error"} />
                    ) : x.onTime === false ? (
                      <StateLabel text="Not answered, late" tone="error" />
                    ) : (
                      <StateLabel text="Clock running" tone="warning" />
                    )}
                  </td>
                  <td data-label="Status">{words.referralStatus[x.status]}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
