import Link from "next/link";
import { Breadcrumb, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import type { ReferralsReport } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { foldEmptyMonths, minutesText, monthRange, percent, reportHref } from "@/lib/reports";
import { getWords } from "@/lib/lang";
import { ReportHeader } from "../report-header";

/** REF-05: how fast referrals got an answer, month by month, and the referrals behind each month. */
export async function ReferralsView({ r, query }: { r: ReferralsReport; query: Record<string, string> }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.reports.referrals;
  const current = r.today.slice(0, 7);
  const monthHref = (m: string) => reportHref("referrals", { month: m });
  // REF-05: a run of months without referrals is one muted row, not a block of zeros.
  const runs = foldEmptyMonths(r.months, (m) => m.received === 0, [current, r.month]);
  return (
    <>
      <ReportHeader name="referrals" exportQuery={query} />

      {r.month && (
        <Breadcrumb>
          <li><Link href={reportHref("referrals")}>{w.allMonths}</Link></li>
          <li><span aria-current="page">{f.label(f.month(r.month))}</span></li>
        </Breadcrumb>
      )}

      <Card className="@container">
        <Table size="sm" stack="xl">
          <thead>
            <tr>
              <th scope="col">{w.month}</th>
              <th scope="col" className="text-end">{w.received}</th>
              <th scope="col" className="text-end">{w.onTimeHead}</th>
              <th scope="col" className="text-end">{w.late}</th>
              <th scope="col" className="text-end whitespace-nowrap">{w.averageHead}</th>
              <th scope="col" className="hidden text-end @3xl:table-cell">{w.accepted}</th>
              <th scope="col" className="hidden text-end @3xl:table-cell">{w.waitlisted}</th>
              <th scope="col" className="hidden text-end @3xl:table-cell">{w.declined}</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => {
              if (run.kind === "empty") {
                return (
                  <tr key={run.from}>
                    <td colSpan={8} className="text-sm text-secondary">{w.noneIn(monthRange(run.from, run.to, lang))}</td>
                  </tr>
                );
              }
              const m = run.row;
              return (
              <tr key={m.month} aria-current={m.month === r.month ? "true" : undefined} className={`row-link-host ${m.month === r.month ? "bg-base-200" : ""}`}>
                <th scope="row">
                  {m.received ? (
                    <Link href={monthHref(m.month)} className="link link-hover font-semibold whitespace-nowrap row-link">{f.label(f.monthYear(m.month))}</Link>
                  ) : (
                    <span className="font-semibold whitespace-nowrap">{f.label(f.monthYear(m.month))}</span>
                  )}
                  {m.month === current && <span className="block text-sm font-normal text-secondary">{w.toDate}</span>}
                </th>
                <td data-label={w.received} className="text-end tabular-nums">{m.received}</td>
                <td data-label={w.onTimeHead} className="text-end whitespace-nowrap tabular-nums">
                  {percent(m.onTime, m.onTime + m.late)}
                  {m.onTime + m.late > 0 && <span className="text-secondary">{w.of(m.onTime + m.late)}</span>}
                </td>
                <td data-label={w.late} className={`text-end tabular-nums ${m.late ? "font-semibold text-error" : ""}`}>{m.late}</td>
                <td data-label={w.averageHead} className="text-end whitespace-nowrap tabular-nums">{m.averageMinutes === null ? "–" : minutesText(m.averageMinutes, lang)}</td>
                <td data-label={w.accepted} className="hidden text-end tabular-nums @3xl:table-cell">{m.accepted}</td>
                <td data-label={w.waitlisted} className="hidden text-end tabular-nums @3xl:table-cell">{m.waitlisted}</td>
                <td data-label={w.declined} className="hidden text-end tabular-nums @3xl:table-cell">{m.declined}</td>
              </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
      <p className="-mt-2 text-sm text-secondary">
        {w.note}
      </p>

      {/* D-117: what stops the agency from taking people: hours, staff near them, a language. */}
      {r.reasons.length > 0 && (
        <Card className="card-table @container">
          <CardBody className="gap-0.5 pb-3">
            <Heading level={3} size={5}>{w.reasons}</Heading>
            <p className="text-sm text-secondary">{w.reasonsText}</p>
          </CardBody>
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.reasons}</caption>
            <thead>
              <tr>
                <th scope="col">{w.reason}</th>
                <th scope="col">{w.status}</th>
                <th scope="col" className="text-end">{w.count}</th>
              </tr>
            </thead>
            <tbody>
              {r.reasons.map((x) => (
                <tr key={`${x.status}-${x.reason}`}>
                  <th scope="row" className="font-normal">{terms.referralReason[x.reason]}</th>
                  <td>{terms.referralStatus[x.status]}</td>
                  <td data-label={w.count} className="text-end tabular-nums">{x.count}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {r.month && (
        <Card className="card-table @container">
          <CardBody className="pb-0">
            <Heading level={3} size={5}>{w.receivedIn(f.month(r.month), r.referrals.length)}</Heading>
          </CardBody>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.received}</th>
                <th scope="col">{w.referral}</th>
                <th scope="col">{w.firstAnswer}</th>
                <th scope="col">{w.status}</th>
              </tr>
            </thead>
            <tbody>
              {r.referrals.map((x) => (
                <tr key={x.id} className="row-link-host">
                  <th scope="row" className="font-normal">
                    <Link href={`/referrals/${x.id}`} className="link link-hover font-semibold whitespace-nowrap row-link">{f.dateShort(x.receivedAt.day)}</Link>
                    <span className="block text-sm text-secondary">{f.clock(x.receivedAt.time)}</span>
                  </th>
                  <td data-label={w.referral}>
                    <span className="whitespace-nowrap">{x.name}</span> <span className="text-secondary">· {x.center}</span>
                  </td>
                  <td data-label={w.firstAnswer}>
                    {x.minutes !== null && x.onTime ? (
                      <StateLabel text={minutesText(x.minutes, lang)} tone="ok" />
                    ) : x.minutes !== null ? (
                      // D-62: the badge says "Late"; how long it took reads beside it.
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <StateLabel text={w.late} tone="error" />
                        <span className="text-sm whitespace-nowrap text-secondary tabular-nums">{minutesText(x.minutes, lang)}</span>
                      </span>
                    ) : x.onTime === false ? (
                      <StateLabel text={w.notAnswered} tone="error" />
                    ) : (
                      <StateLabel text={w.running} tone="warning" />
                    )}
                  </td>
                  <td data-label={w.status}>{terms.referralStatus[x.status]}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
