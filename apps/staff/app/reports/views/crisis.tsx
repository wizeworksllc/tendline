import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import { REPORT_MONTHS, type CrisisReport } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { monthLabel, monthShort } from "@/lib/billing";
import { formatShortDay } from "@/lib/format";
import { minutesText, monthOptions, percent, reportHref } from "@/lib/reports";
import { getWords } from "@/lib/lang";
import { clock } from "@/lib/visits";
import { words } from "@/lib/words";
import { MeterList } from "../meter-list";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

/** CRISIS-04: the month's crisis calls, how they ended, and the follow-ups still open. */
export async function CrisisView({ r, query }: { r: CrisisReport; query: Record<string, string> }) {
  const { lang } = await getWords();
  const current = r.today.slice(0, 7);
  const month = r.month === current ? undefined : r.month;
  const outcomeHref = (outcome: string) => reportHref("crisis", { month, outcome });
  const listTitle = r.outcome === "all" ? "All calls" : r.outcome ? words.crisisOutcome[r.outcome] : "";
  return (
    <>
      <ReportHeader name="crisis" title={`Crisis calls, ${r.monthOver ? monthLabel(r.month) : `${monthShort(r.month, lang)} to date`}`} exportQuery={query}>
        <RangeSelect label="Month" param="month" value={r.month} fallback={current} options={monthOptions(r.today, REPORT_MONTHS, lang)} reset={["outcome"]} />
      </ReportHeader>

      {r.calls ? (
        <>
          <Card>
            <Stats className="grid w-full auto-cols-fr md:grid-flow-col max-md:stats-vertical">
              <Stat>
                <StatTitle>Calls</StatTitle>
                <StatValue className="tabular-nums">{r.calls}</StatValue>
                <StatDesc><Link href={outcomeHref("all")} className="link link-primary">See every call</Link></StatDesc>
              </Stat>
              <Stat>
                <StatTitle>Average length</StatTitle>
                <StatValue className="tabular-nums">{r.averageMinutes === null ? "–" : minutesText(r.averageMinutes, lang)}</StatValue>
                <StatDesc>Of calls with a length logged</StatDesc>
              </Stat>
              <Stat>
                <StatTitle>Follow-ups open</StatTitle>
                <StatValue className="tabular-nums">{r.followUps.open}</StatValue>
                <StatDesc>
                  {r.followUps.open ? <Link href="/crisis/calls" className="link link-primary">Go to crisis calls</Link> : `${r.followUps.done} done`}
                </StatDesc>
              </Stat>
            </Stats>
          </Card>

          <Card>
            <CardBody className="gap-4">
              <Heading level={3} size={5}>How the calls ended</Heading>
              <MeterList
                label="Calls by outcome"
                meters={r.outcomes.map((o) => ({
                  key: o.outcome,
                  label: words.crisisOutcome[o.outcome],
                  href: outcomeHref(o.outcome),
                  value: o.count,
                  max: r.calls,
                  figure: `${o.count} · ${percent(o.count, r.calls)}`,
                }))}
              />
              <p className="text-sm text-secondary">Bar: share of the month&apos;s calls. Open an outcome to see its calls.</p>
            </CardBody>
          </Card>
        </>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<PhoneCall aria-hidden />}
              title={`No crisis calls in ${monthLabel(r.month)}`}
              description="Calls logged on the crisis line show here."
              actions={<Link href="/crisis" className="btn">Go to the crisis line</Link>}
            />
          </CardBody>
        </Card>
      )}

      {r.outcome && (
        <>
          <Breadcrumb>
            <li><Link href={reportHref("crisis", { month })}>All outcomes</Link></li>
            <li><span aria-current="page">{listTitle}</span></li>
          </Breadcrumb>
          <Card className="@container">
            <CardBody className="pb-0">
              <Heading level={3} size={5}>{listTitle} ({r.list.length})</Heading>
            </CardBody>
            {r.list.length ? (
              <Table stack="lg">
                <thead>
                  <tr>
                    <th scope="col">Received</th>
                    <th scope="col">Client</th>
                    <th scope="col">Taken by</th>
                    <th scope="col">Outcome</th>
                    <th scope="col">Follow-up</th>
                  </tr>
                </thead>
                <tbody>
                  {r.list.map((x) => (
                    <tr key={x.id}>
                      <th scope="row" className="font-normal">
                        <span className="font-semibold">{formatShortDay(x.receivedAt.day)}</span>
                        <span className="block text-sm text-secondary">
                          {clock(x.receivedAt.time)}
                          {x.minutes !== null && ` · ${minutesText(x.minutes, lang)}`}
                        </span>
                      </th>
                      <td data-label="Client"><Link href={`/clients/${x.clientId}`} className="link link-hover">{x.initials}</Link></td>
                      <td data-label="Taken by">{x.takenBy}</td>
                      <td data-label="Outcome">{words.crisisOutcome[x.outcome]}</td>
                      <td data-label="Follow-up">
                        {x.followUp === "none" ? (
                          <span className="text-secondary">None</span>
                        ) : (
                          <StateLabel text={`${words.followUpKind[x.followUp]}, ${x.followUpDone ? "done" : "open"}`} tone={x.followUpDone ? "ok" : "warning"} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <CardBody>
                <p className="text-secondary">No call in {monthLabel(r.month)} ended this way.</p>
              </CardBody>
            )}
          </Card>
        </>
      )}
    </>
  );
}
