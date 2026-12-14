import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { REPORT_BILLING_MONTHS, type BillingCenterRow, type BillingReport } from "@tendline/contracts";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { Receipt } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { monthTabs } from "@/lib/billing";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { reportHref } from "@/lib/reports";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

type BillingWords = StaffWords["office"]["reports"]["billing"];

/** BILL-05, BILL-06: each Regional Center's billing over the months covered, and its months behind it. */
export async function BillingView({ r, query }: { r: BillingReport; query: Record<string, string> }) {
  const { t, f } = await getWords();
  const w = t.office.reports.billing;
  const days = (n: number | null) => (n === null ? "–" : w.days(n));
  const months = r.months === REPORT_BILLING_MONTHS[0] ? undefined : r.months;
  const centerHref = (id: string) => reportHref("billing", { months, center: id });
  const last = monthTabs(r.today.slice(0, 7), 2)[1]!;
  return (
    <>
      <ReportHeader name="billing" about={w.about(f.month(r.from), f.month(last))} exportQuery={query}>
        <RangeSelect
          label={w.months}
          param="months"
          value={String(r.months)}
          fallback={String(REPORT_BILLING_MONTHS[0])}
          options={REPORT_BILLING_MONTHS.map((n) => ({ value: String(n), label: w.last(n) }))}
          reset={["center"]}
        />
      </ReportHeader>

      {r.center && (
        <Breadcrumb>
          <li><Link href={reportHref("billing", { months })}>{w.all}</Link></li>
          <li><span aria-current="page">{r.center.name}</span></li>
        </Breadcrumb>
      )}

      {r.rows.length ? (
        <>
        <Card className="@container">
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.center}</th>
                <th scope="col" className="text-end">{w.billed}</th>
                <th scope="col" className="text-end">{w.paid}</th>
                <th scope="col" className="text-end">{w.awaiting}</th>
                <th scope="col" className="text-end">{w.short}</th>
                <th scope="col" className="hidden text-end whitespace-nowrap @4xl:table-cell">{w.averagePayHead}</th>
                <th scope="col" className="whitespace-nowrap">{w.notEnteredShort}</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((row) => (
                <Row key={row.center.id} row={row} href={centerHref(row.center.id)} current={row.center.id === r.center?.id} w={w} f={f} days={days} />
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">
                  {w.all}
                  <span className="block text-sm font-normal text-secondary @4xl:hidden">{w.averagePayHead}: {days(r.totals.averageDaysToPay)}</span>
                </th>
                <td data-label={w.billed} className="text-end tabular-nums">{dollars(r.totals.billedCents)}</td>
                <td data-label={w.paid} className="text-end tabular-nums">{dollars(r.totals.paidCents)}</td>
                <td data-label={w.awaiting} className="text-end tabular-nums">{dollars(r.totals.awaitingCents)}</td>
                <td data-label={w.short} className="text-end tabular-nums">{dollars(r.totals.shortCents)}</td>
                <td data-label={w.averagePayHead} className="hidden text-end whitespace-nowrap tabular-nums @4xl:table-cell">{days(r.totals.averageDaysToPay)}</td>
                <td data-label={w.notEnteredShort} className="tabular-nums">{r.totals.notEntered.length}</td>
              </tr>
            </tfoot>
          </Table>
        </Card>
        <p className="-mt-2 text-sm text-secondary">{w.note}</p>
        </>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Receipt aria-hidden />}
              title={w.emptyTitle}
              description={w.emptyText}
              actions={<Link href="/settings/regional-centers" className="btn">{w.emptyAction}</Link>}
            />
          </CardBody>
        </Card>
      )}

      {r.center && (
        <Card className="card-table @container">
          <CardBody className="pb-0">
            <Heading level={3} size={5}>{w.monthsEntered(r.center.name, r.invoices.length)}</Heading>
          </CardBody>
          {r.invoices.length ? (
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.month}</th>
                  <th scope="col" className="text-end">{w.billed}</th>
                  <th scope="col">{w.entered}</th>
                  <th scope="col">{w.payment}</th>
                </tr>
              </thead>
              <tbody>
                {r.invoices.map((i) => {
                  const short = i.paidCents !== null ? i.amountCents - i.paidCents : 0;
                  return (
                    <tr key={i.month} className="row-link-host">
                      <th scope="row">
                        <Link href={`/billing/${r.center!.id}?month=${i.month}`} className="link link-hover font-semibold whitespace-nowrap row-link">{f.label(f.monthYear(i.month))}</Link>
                      </th>
                      <td data-label={w.billed} className="text-end tabular-nums">{dollars(i.amountCents)}</td>
                      <td data-label={w.entered} className="tabular-nums">{f.dateShort(i.enteredOn)}</td>
                      <td data-label={w.payment}>
                        <span className="flex flex-col items-start gap-1">
                          {i.paidCents === null ? (
                            <StateLabel text={w.awaitingPayment} tone="warning" />
                          ) : short > 0 ? (
                            <StateLabel text={w.paidShort(dollars(short))} tone="error" />
                          ) : (
                            <StateLabel text={w.paidOn(f.dateShort(i.paidOn!))} tone="ok" />
                          )}
                          {i.note && <span className="text-sm text-secondary">{i.note}</span>}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          ) : (
            <CardBody>
              <p className="text-secondary">{w.nothingEntered(r.center.name)}</p>
            </CardBody>
          )}
        </Card>
      )}
    </>
  );
}

function Row({ row, href, current, w, f, days }: { row: BillingCenterRow; href: string; current: boolean; w: BillingWords; f: StaffFormat; days: (n: number | null) => string }) {
  return (
    <tr aria-current={current ? "true" : undefined} className={`row-link-host ${current ? "bg-base-200" : ""}`}>
      <th scope="row" className="font-normal">
        <span className="flex flex-col gap-0.5">
          {/* The short name keeps the column narrow; the full name is the link's title and the export's. */}
          <Link href={href} title={row.center.shortName ? row.center.name : undefined} className="link link-hover font-semibold whitespace-nowrap row-link">{row.center.shortName ?? row.center.name}</Link>
          <span className="text-sm text-secondary">{w.enteredCount(row.entered)}</span>
          {/* The average-days column only fits a wide table; narrower, it sits under the name. */}
          <span className="text-sm text-secondary @4xl:hidden">{w.averagePayHead}: {days(row.averageDaysToPay)}</span>
        </span>
      </th>
      <td data-label={w.billed} className="text-end tabular-nums">{dollars(row.billedCents)}</td>
      <td data-label={w.paid} className="text-end tabular-nums">{dollars(row.paidCents)}</td>
      <td data-label={w.awaiting} className="text-end tabular-nums">{dollars(row.awaitingCents)}</td>
      <td data-label={w.short} className={`text-end tabular-nums ${row.shortCents ? "font-semibold text-error" : ""}`}>{dollars(row.shortCents)}</td>
      <td data-label={w.averagePayHead} className="hidden text-end whitespace-nowrap tabular-nums @4xl:table-cell">{days(row.averageDaysToPay)}</td>
      <td data-label={w.notEnteredShort}>
        {row.notEntered.length ? (
          <span className="flex flex-wrap gap-x-2">
            {row.notEntered.map((m) => (
              <Link key={m} href={`/billing/${row.center.id}?month=${m}`} className="link link-primary whitespace-nowrap row-link-over">{f.label(f.monthYear(m))}</Link>
            ))}
          </span>
        ) : (
          <span className="text-secondary">{w.none}</span>
        )}
      </td>
    </tr>
  );
}
