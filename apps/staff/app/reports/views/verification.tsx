import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { REPORT_MONTHS, type VerificationReport } from "@tendline/contracts";
import { ClipboardCheck } from "@tendline/ui/icons";
import { monthShort } from "@/lib/billing";
import { monthOptions, percent, reportHref } from "@/lib/reports";
import { getWords } from "@/lib/lang";
import { MeterList } from "../meter-list";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

/** VISIT-03: the share of visits that passed every check, per person, and the checks that fail most. */
export async function VerificationView({ r, query }: { r: VerificationReport; query: Record<string, string> }) {
  const { lang, t: tw, terms, f } = await getWords();
  const w = tw.office.reports.verification;
  const current = r.today.slice(0, 7);
  const month = r.month === current ? undefined : r.month;
  const visits = (staffId: string) => reportHref("hours", { month, staff: staffId });
  const t = r.totals;
  return (
    <>
      <ReportHeader name="verification" title={tw.office.reports.titled(w.title, r.monthOver ? f.month(r.month) : tw.shared.report.monthToDate(monthShort(r.month, lang)))} exportQuery={query}>
        <RangeSelect label={tw.office.reports.month} param="month" value={r.month} fallback={current} options={monthOptions(r.today, REPORT_MONTHS, lang)} />
      </ReportHeader>

      {r.rows.length ? (
        <>
          <Card>
            <CardBody className="gap-4">
              <MeterList
                label={w.byPerson}
                meters={r.rows.map((row) => ({
                  key: row.staff.id,
                  label: row.staff.name,
                  href: visits(row.staff.id),
                  value: row.verified,
                  max: row.visits,
                  figure: w.figure(percent(row.verified, row.visits), row.visits),
                }))}
              />
              <p className="text-sm text-secondary">
                {w.barNote(percent(t.verified, t.visits))}
              </p>
            </CardBody>
          </Card>

          <div className="grid grid-cols-1 items-start gap-page xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card className="@container">
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <th scope="col">{w.person}</th>
                    <th scope="col" className="text-end">{w.visits}</th>
                    <th scope="col" className="text-end">{w.verified}</th>
                    <th scope="col" className="text-end">{w.flagged}</th>
                    <th scope="col" className="text-end whitespace-nowrap">{w.manualHead}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.rows.map((row) => (
                    <tr key={row.staff.id} className="row-link-host">
                      <th scope="row" className="font-normal">
                        <span className="flex flex-col gap-0.5">
                          <Link href={visits(row.staff.id)} className="link link-hover font-semibold whitespace-nowrap row-link">{row.staff.name}</Link>
                          {row.staff.region && <span className="text-sm text-secondary">{row.staff.region}</span>}
                        </span>
                      </th>
                      <td data-label={w.visits} className="text-end tabular-nums">{row.visits}</td>
                      <td data-label={w.verified} className="text-end tabular-nums">{percent(row.verified, row.visits)}</td>
                      <td data-label={w.flagged} className="text-end tabular-nums">{row.flagged}</td>
                      <td data-label={w.manualHead} className="text-end tabular-nums">{row.manual}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">{w.allStaff}</th>
                    <td data-label={w.visits} className="text-end tabular-nums">{t.visits}</td>
                    <td data-label={w.verified} className="text-end tabular-nums">{percent(t.verified, t.visits)}</td>
                    <td data-label={w.flagged} className="text-end tabular-nums">{t.flagged}</td>
                    <td data-label={w.manualHead} className="text-end tabular-nums">{t.manual}</td>
                  </tr>
                </tfoot>
              </Table>
            </Card>

            <Card>
              <CardBody className="gap-2">
                <Heading level={3} size={5}>{w.failed}</Heading>
                {r.flags.length ? (
                  <>
                    <List>
                      {r.flags.map((x) => (
                        <ListRow key={x.code} className="justify-between gap-4 px-0 py-2">
                          <span>{terms.visitFlag[x.code]}</span>
                          <span className="tabular-nums">{x.count}</span>
                        </ListRow>
                      ))}
                    </List>
                    <p className="text-sm text-secondary">
                      {w.moreThanOne} <Link href="/visits/list?view=review&month=all" className="link link-primary">{w.review}</Link>
                    </p>
                  </>
                ) : (
                  <p className="text-secondary">{w.allPassed}</p>
                )}
              </CardBody>
            </Card>
          </div>
        </>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<ClipboardCheck aria-hidden />}
              title={w.emptyTitle(f.month(r.month))}
              description={w.emptyText}
            />
          </CardBody>
        </Card>
      )}
    </>
  );
}
