import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import { REPORT_MONTHS, type CrisisReport } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { minutesText, monthOptions, percent, reportHref } from "@/lib/reports";
import { getWords } from "@/lib/lang";
import { MeterList } from "../meter-list";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

/** CRISIS-04: the month's crisis calls, how they ended, and the follow-ups still open. */
export async function CrisisView({ r, query }: { r: CrisisReport; query: Record<string, string> }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.reports.crisis;
  const current = r.today.slice(0, 7);
  const month = r.month === current ? undefined : r.month;
  const outcomeHref = (outcome: string) => reportHref("crisis", { month, outcome });
  const listTitle = r.outcome === "all" ? w.allCalls : r.outcome ? terms.crisisOutcome[r.outcome] : "";
  return (
    <>
      <ReportHeader name="crisis" title={t.office.reports.titled(w.title, r.monthOver ? f.month(r.month) : t.shared.report.monthToDate(monthShort(r.month, lang)))} exportQuery={query}>
        <RangeSelect label={t.office.reports.month} param="month" value={r.month} fallback={current} options={monthOptions(r.today, REPORT_MONTHS, lang)} reset={["outcome"]} />
      </ReportHeader>

      {r.calls ? (
        <>
          <Card>
            <Stats className="grid w-full auto-cols-fr md:grid-flow-col max-md:stats-vertical">
              <Stat>
                <StatTitle>{w.calls}</StatTitle>
                <StatValue className="tabular-nums">{r.calls}</StatValue>
                <StatDesc><Link href={outcomeHref("all")} className="link link-primary">{w.seeEvery}</Link></StatDesc>
              </Stat>
              <Stat>
                <StatTitle>{w.averageLength}</StatTitle>
                <StatValue className="tabular-nums">{r.averageMinutes === null ? "–" : minutesText(r.averageMinutes, lang)}</StatValue>
                <StatDesc>{w.ofLogged}</StatDesc>
              </Stat>
              <Stat>
                <StatTitle>{w.followUpsOpen}</StatTitle>
                <StatValue className="tabular-nums">{r.followUps.open}</StatValue>
                <StatDesc>
                  {r.followUps.open ? <Link href="/crisis/calls" className="link link-primary">{w.goCalls}</Link> : w.done(r.followUps.done)}
                </StatDesc>
              </Stat>
            </Stats>
          </Card>

          <Card>
            <CardBody className="gap-4">
              <Heading level={3} size={5}>{w.howEnded}</Heading>
              <MeterList
                label={w.byOutcome}
                meters={r.outcomes.map((o) => ({
                  key: o.outcome,
                  label: terms.crisisOutcome[o.outcome],
                  href: outcomeHref(o.outcome),
                  value: o.count,
                  max: r.calls,
                  figure: `${o.count} · ${percent(o.count, r.calls)}`,
                }))}
              />
              <p className="text-sm text-secondary">{w.barNote}</p>
            </CardBody>
          </Card>
        </>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<PhoneCall aria-hidden />}
              title={w.emptyTitle(f.month(r.month))}
              description={w.emptyText}
              actions={<Link href="/crisis" className="btn">{w.emptyAction}</Link>}
            />
          </CardBody>
        </Card>
      )}

      {r.outcome && (
        <>
          <Breadcrumb>
            <li><Link href={reportHref("crisis", { month })}>{w.allOutcomes}</Link></li>
            <li><span aria-current="page">{listTitle}</span></li>
          </Breadcrumb>
          <Card className="card-table @container">
            <CardBody className="pb-0">
              <Heading level={3} size={5}>{listTitle} ({r.list.length})</Heading>
            </CardBody>
            {r.list.length ? (
              <Table size="sm" stack="lg">
                <thead>
                  <tr>
                    <th scope="col">{w.received}</th>
                    <th scope="col">{w.client}</th>
                    <th scope="col">{w.takenBy}</th>
                    <th scope="col">{w.outcome}</th>
                    <th scope="col">{w.followUp}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.list.map((x) => (
                    <tr key={x.id}>
                      <th scope="row" className="font-normal">
                        <span className="font-semibold whitespace-nowrap">{f.dateShort(x.receivedAt.day)}</span>
                        <span className="block text-sm text-secondary">
                          {f.clock(x.receivedAt.time)}
                          {x.minutes !== null && ` · ${minutesText(x.minutes, lang)}`}
                        </span>
                      </th>
                      <td data-label={w.client}><Link href={`/clients/${x.clientId}`} className="link link-hover whitespace-nowrap">{x.name}</Link></td>
                      <td data-label={w.takenBy} className="whitespace-nowrap">{x.takenBy}</td>
                      <td data-label={w.outcome}>{terms.crisisOutcome[x.outcome]}</td>
                      <td data-label={w.followUp}>
                        {x.followUp === "none" ? (
                          <span className="text-secondary">{w.none}</span>
                        ) : (
                          <StateLabel text={w.followUpState(terms.followUpKind[x.followUp], x.followUpDone)} tone={x.followUpDone ? "ok" : "warning"} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <CardBody>
                <p className="text-secondary">{w.noneEnded(f.month(r.month))}</p>
              </CardBody>
            )}
          </Card>
        </>
      )}
    </>
  );
}
