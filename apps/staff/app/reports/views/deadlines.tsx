import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { REPORT_MONTHS, type ReportDeadlinesReport } from "@tendline/contracts";
import { FileClock } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { RangeSelect } from "@/components/range-select";
import { clientLabel, seesAllNames } from "@/lib/clients";
import { monthShort } from "@/lib/billing";
import { getWords } from "@/lib/lang";
import { dueHref, dueTone } from "@/lib/report-deadlines";
import { monthOptions, percent, reportHref } from "@/lib/reports";
import { currentUser } from "@/lib/session";
import { ReportHeader } from "../report-header";

/** RPT-04 (D-69): reports not met yet, then how many each writer met on time in the month. */
export async function DeadlinesView({ r, query }: { r: ReportDeadlinesReport; query: Record<string, string> }) {
  const [{ lang, t, terms, f }, me] = await Promise.all([getWords(), currentUser()]);
  const w = t.clinical.deadlines;
  const full = seesAllNames(me?.roles ?? []);
  const current = r.today.slice(0, 7);
  const month = r.month === current ? undefined : r.month;
  const late = r.open.filter((d) => d.state === "late").length;
  const rate = (onTime: number, lateCount: number) => percent(onTime, onTime + lateCount);
  return (
    <>
      <ReportHeader name="deadlines" about={w.about(late, r.open.length)} exportQuery={query}>
        <RangeSelect label={w.month} param="month" value={r.month} fallback={current} options={monthOptions(r.today, REPORT_MONTHS, lang)} />
      </ReportHeader>

      {r.writer && (
        <Breadcrumb>
          <li><Link href={reportHref("deadlines", { month })}>{w.allWritersCrumb}</Link></li>
          <li><span aria-current="page">{r.writer.name}</span></li>
        </Breadcrumb>
      )}

      <section aria-labelledby="open-reports" className="flex flex-col gap-3">
        <Heading level={3} size={5} id="open-reports">{w.open} ({r.open.length})</Heading>
        {r.open.length ? (
          <Card className="@container">
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.client}</th>
                  <th scope="col">{w.report}</th>
                  <th scope="col">{w.writer}</th>
                  <th scope="col">{w.due}</th>
                  <th scope="col">{w.state}</th>
                </tr>
              </thead>
              <tbody>
                {r.open.map((d) => (
                  <tr key={d.id} className="row-link-host">
                    <th scope="row">
                      <Link href={dueHref(d)} className="link link-hover row-link">{clientLabel(d.client, full)}</Link>
                    </th>
                    <td data-label={w.report}>{d.kind.name}</td>
                    <td data-label={w.writer}>{d.writer.name}</td>
                    <td data-label={w.due} className="tabular-nums whitespace-nowrap">{f.dateShort(d.dueOn)}</td>
                    <td><StateLabel tone={dueTone(d, r.today)} text={terms.reportDueState[d.state]} /></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<FileClock aria-hidden />} title={w.emptyOpen} description={w.emptyOpenText} />
            </CardBody>
          </Card>
        )}
      </section>

      <section aria-labelledby="on-time" className="flex flex-col gap-3">
        <Heading level={3} size={5} id="on-time">
          {t.office.reports.titled(w.byWriter, r.month === current ? t.shared.report.monthToDate(monthShort(r.month, lang)) : f.month(r.month))}
        </Heading>
        {r.byWriter.length ? (
          <Card className="@container">
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.writer}</th>
                  <th scope="col" className="text-end">{w.reports}</th>
                  <th scope="col" className="text-end">{w.onTime}</th>
                  <th scope="col" className="text-end">{w.late}</th>
                  <th scope="col" className="text-end">{w.notYet}</th>
                  <th scope="col" className="text-end">{w.rate}</th>
                </tr>
              </thead>
              <tbody>
                {r.byWriter.map((x) => (
                  <tr
                    key={x.writer.id}
                    aria-current={x.writer.id === r.writer?.id ? "true" : undefined}
                    className={`row-link-host ${x.writer.id === r.writer?.id ? "bg-base-200" : ""}`}
                  >
                    <th scope="row">
                      <Link href={reportHref("deadlines", { month, writer: x.writer.id })} className="link link-hover row-link">{x.writer.name}</Link>
                    </th>
                    <td data-label={w.reports} className="text-end tabular-nums">{x.due}</td>
                    <td data-label={w.onTime} className="text-end tabular-nums">{x.onTime}</td>
                    <td data-label={w.late} className={`text-end tabular-nums ${x.late ? "font-semibold" : ""}`}>{x.late}</td>
                    <td data-label={w.notYet} className="text-end tabular-nums">{x.open}</td>
                    <td data-label={w.rate} className="text-end tabular-nums">{rate(x.onTime, x.late)}</td>
                  </tr>
                ))}
                {r.byWriter.length > 1 && (
                  <tr className="font-semibold">
                    <th scope="row">{w.total}</th>
                    <td data-label={w.reports} className="text-end tabular-nums">{r.totals.due}</td>
                    <td data-label={w.onTime} className="text-end tabular-nums">{r.totals.onTime}</td>
                    <td data-label={w.late} className="text-end tabular-nums">{r.totals.late}</td>
                    <td data-label={w.notYet} className="text-end tabular-nums">{r.totals.open}</td>
                    <td data-label={w.rate} className="text-end tabular-nums">{rate(r.totals.onTime, r.totals.late)}</td>
                  </tr>
                )}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<FileClock aria-hidden />} title={w.emptyMonth(f.month(r.month))} />
            </CardBody>
          </Card>
        )}
        <p className="text-sm text-secondary">{w.note}</p>
      </section>
    </>
  );
}
