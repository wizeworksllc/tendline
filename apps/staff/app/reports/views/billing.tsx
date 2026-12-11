import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { REPORT_BILLING_MONTHS, type BillingCenterRow, type BillingReport } from "@tendline/contracts";
import { Receipt } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { monthLabel, monthTabs } from "@/lib/billing";
import { dollars, formatShortDay } from "@/lib/format";
import { reportHref } from "@/lib/reports";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

const days = (n: number | null) => (n === null ? "–" : `${n} days`);

/** BILL-05, BILL-06: each Regional Center's billing over the months covered, and its months behind it. */
export function BillingView({ r, query }: { r: BillingReport; query: Record<string, string> }) {
  const months = r.months === REPORT_BILLING_MONTHS[0] ? undefined : r.months;
  const centerHref = (id: string) => reportHref("billing", { months, center: id });
  const last = monthTabs(r.today.slice(0, 7), 2)[1]!;
  return (
    <>
      <ReportHeader
        name="billing"
        about={`Months ended from ${monthLabel(r.from)} to ${monthLabel(last)}. Billed is what was entered in eBilling; awaiting is entered and not paid yet.`}
        exportQuery={query}
      >
        <RangeSelect
          label="Months"
          param="months"
          value={String(r.months)}
          fallback={String(REPORT_BILLING_MONTHS[0])}
          options={REPORT_BILLING_MONTHS.map((n) => ({ value: String(n), label: `Last ${n} months` }))}
          reset={["center"]}
        />
      </ReportHeader>

      {r.center && (
        <Breadcrumb>
          <li><Link href={reportHref("billing", { months })}>All Regional Centers</Link></li>
          <li><span aria-current="page">{r.center.name}</span></li>
        </Breadcrumb>
      )}

      {r.rows.length ? (
        <Card className="@container">
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Regional Center</th>
                <th scope="col" className="text-end">Billed</th>
                <th scope="col" className="text-end">Paid</th>
                <th scope="col" className="text-end">Awaiting</th>
                <th scope="col" className="text-end">Short</th>
                <th scope="col" className="text-end">Average time to pay</th>
                <th scope="col">Months not entered</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((row) => (
                <Row key={row.center.id} row={row} href={centerHref(row.center.id)} current={row.center.id === r.center?.id} />
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">All Regional Centers</th>
                <td data-label="Billed" className="text-end tabular-nums">{dollars(r.totals.billedCents)}</td>
                <td data-label="Paid" className="text-end tabular-nums">{dollars(r.totals.paidCents)}</td>
                <td data-label="Awaiting" className="text-end tabular-nums">{dollars(r.totals.awaitingCents)}</td>
                <td data-label="Short" className="text-end tabular-nums">{dollars(r.totals.shortCents)}</td>
                <td data-label="Average time to pay" className="text-end tabular-nums">{days(r.totals.averageDaysToPay)}</td>
                <td data-label="Months not entered" className="tabular-nums">{r.totals.notEntered.length}</td>
              </tr>
            </tfoot>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Receipt aria-hidden />}
              title="No Regional Centers yet"
              description="Add a Regional Center with its services and rates, and its billing shows here."
              actions={<Link href="/settings/regional-centers" className="btn">Go to Regional Centers</Link>}
            />
          </CardBody>
        </Card>
      )}

      {r.center && (
        <Card className="@container">
          <CardBody className="pb-0">
            <Heading level={3} size={5}>{r.center.name}: months entered ({r.invoices.length})</Heading>
          </CardBody>
          {r.invoices.length ? (
            <Table stack="lg">
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col" className="text-end">Billed</th>
                  <th scope="col">Entered</th>
                  <th scope="col">Payment</th>
                </tr>
              </thead>
              <tbody>
                {r.invoices.map((i) => {
                  const short = i.paidCents !== null ? i.amountCents - i.paidCents : 0;
                  return (
                    <tr key={i.month}>
                      <th scope="row">
                        <Link href={`/billing/${r.center!.id}?month=${i.month}`} className="link link-hover font-semibold">{monthLabel(i.month)}</Link>
                      </th>
                      <td data-label="Billed" className="text-end tabular-nums">{dollars(i.amountCents)}</td>
                      <td data-label="Entered" className="tabular-nums">{formatShortDay(i.enteredOn)}</td>
                      <td data-label="Payment">
                        <span className="flex flex-col items-start gap-1">
                          {i.paidCents === null ? (
                            <StateLabel text="Awaiting payment" tone="warning" />
                          ) : short > 0 ? (
                            <StateLabel text={`Paid ${formatShortDay(i.paidOn!)}, ${dollars(short)} short`} tone="error" />
                          ) : (
                            <StateLabel text={`Paid ${formatShortDay(i.paidOn!)}`} tone="ok" />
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
              <p className="text-secondary">Nothing was entered in eBilling for {r.center.name} in these months.</p>
            </CardBody>
          )}
        </Card>
      )}
    </>
  );
}

function Row({ row, href, current }: { row: BillingCenterRow; href: string; current: boolean }) {
  return (
    <tr aria-current={current ? "true" : undefined} className={current ? "bg-base-200" : undefined}>
      <th scope="row" className="font-normal">
        <span className="flex flex-col gap-0.5">
          <Link href={href} className="link link-hover font-semibold">{row.center.name}</Link>
          <span className="text-sm text-secondary">{row.entered} {row.entered === 1 ? "month" : "months"} entered</span>
        </span>
      </th>
      <td data-label="Billed" className="text-end tabular-nums">{dollars(row.billedCents)}</td>
      <td data-label="Paid" className="text-end tabular-nums">{dollars(row.paidCents)}</td>
      <td data-label="Awaiting" className="text-end tabular-nums">{dollars(row.awaitingCents)}</td>
      <td data-label="Short" className={`text-end tabular-nums ${row.shortCents ? "font-semibold text-error" : ""}`}>{dollars(row.shortCents)}</td>
      <td data-label="Average time to pay" className="text-end tabular-nums">{days(row.averageDaysToPay)}</td>
      <td data-label="Months not entered">
        {row.notEntered.length ? (
          <span className="flex flex-wrap gap-x-2">
            {row.notEntered.map((m) => (
              <Link key={m} href={`/billing/${row.center.id}?month=${m}`} className="link link-primary">{monthLabel(m)}</Link>
            ))}
          </span>
        ) : (
          <span className="text-secondary">None</span>
        )}
      </td>
    </tr>
  );
}
