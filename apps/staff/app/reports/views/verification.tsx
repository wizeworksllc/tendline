import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { REPORT_MONTHS, type VerificationReport } from "@tendline/contracts";
import { ClipboardCheck } from "@tendline/ui/icons";
import { monthLabel, monthShort } from "@/lib/billing";
import { monthOptions, percent, reportHref } from "@/lib/reports";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";
import { MeterList } from "../meter-list";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

/** VISIT-03: the share of visits that passed every check, per person, and the checks that fail most. */
export async function VerificationView({ r, query }: { r: VerificationReport; query: Record<string, string> }) {
  const { lang } = await getWords();
  const current = r.today.slice(0, 7);
  const month = r.month === current ? undefined : r.month;
  const visits = (staffId: string) => reportHref("hours", { month, staff: staffId });
  const t = r.totals;
  return (
    <>
      <ReportHeader name="verification" title={`Visit verification, ${r.monthOver ? monthLabel(r.month) : `${monthShort(r.month, lang)} to date`}`} exportQuery={query}>
        <RangeSelect label="Month" param="month" value={r.month} fallback={current} options={monthOptions(r.today, REPORT_MONTHS, lang)} />
      </ReportHeader>

      {r.rows.length ? (
        <>
          <Card>
            <CardBody className="gap-4">
              <MeterList
                label="Verified visits by person"
                meters={r.rows.map((row) => ({
                  key: row.staff.id,
                  label: row.staff.name,
                  href: visits(row.staff.id),
                  value: row.verified,
                  max: row.visits,
                  figure: `${percent(row.verified, row.visits)} of ${row.visits}`,
                }))}
              />
              <p className="text-sm text-secondary">
                Bar: visits that passed every check, out of the visits that took place. {percent(t.verified, t.visits)} across the agency.
              </p>
            </CardBody>
          </Card>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card className="@container">
              <Table stack="lg">
                <thead>
                  <tr>
                    <th scope="col">Person</th>
                    <th scope="col" className="text-end">Visits</th>
                    <th scope="col" className="text-end">Verified</th>
                    <th scope="col" className="text-end">Flagged</th>
                    <th scope="col" className="text-end">Checked in by hand</th>
                  </tr>
                </thead>
                <tbody>
                  {r.rows.map((row) => (
                    <tr key={row.staff.id}>
                      <th scope="row" className="font-normal">
                        <span className="flex flex-col gap-0.5">
                          <Link href={visits(row.staff.id)} className="link link-hover font-semibold">{row.staff.name}</Link>
                          {row.staff.region && <span className="text-sm text-secondary">{row.staff.region}</span>}
                        </span>
                      </th>
                      <td data-label="Visits" className="text-end tabular-nums">{row.visits}</td>
                      <td data-label="Verified" className="text-end tabular-nums">{percent(row.verified, row.visits)}</td>
                      <td data-label="Flagged" className="text-end tabular-nums">{row.flagged}</td>
                      <td data-label="Checked in by hand" className="text-end tabular-nums">{row.manual}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">All staff</th>
                    <td data-label="Visits" className="text-end tabular-nums">{t.visits}</td>
                    <td data-label="Verified" className="text-end tabular-nums">{percent(t.verified, t.visits)}</td>
                    <td data-label="Flagged" className="text-end tabular-nums">{t.flagged}</td>
                    <td data-label="Checked in by hand" className="text-end tabular-nums">{t.manual}</td>
                  </tr>
                </tfoot>
              </Table>
            </Card>

            <Card>
              <CardBody className="gap-2">
                <Heading level={3} size={5}>Checks that failed</Heading>
                {r.flags.length ? (
                  <>
                    <List>
                      {r.flags.map((f) => (
                        <ListRow key={f.code} className="justify-between gap-4 px-0 py-2">
                          <span>{words.visitFlag[f.code]}</span>
                          <span className="tabular-nums">{f.count}</span>
                        </ListRow>
                      ))}
                    </List>
                    <p className="text-sm text-secondary">
                      A visit can fail more than one check. <Link href="/approvals" className="link link-primary">Review flagged visits</Link>
                    </p>
                  </>
                ) : (
                  <p className="text-secondary">Every visit passed every check.</p>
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
              title={`No visits took place in ${monthLabel(r.month)}`}
              description="Visits count here once the consultant checks out."
            />
          </CardBody>
        </Card>
      )}
    </>
  );
}
