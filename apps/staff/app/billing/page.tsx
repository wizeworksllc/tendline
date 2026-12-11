import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { BILLING_MONTH_TABS, type BillingCenterMonth } from "@tendline/contracts";
import { Building2, CircleCheck, Receipt, Wallet } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { centerState, monthLabel, monthShort, monthTabs, unitsText } from "@/lib/billing";
import { dollars, formatShortDay } from "@/lib/format";
import { rights } from "@/lib/rights";
import { getBilling } from "./data";
import { HeldList } from "./held-list";
import { getWords } from "@/lib/lang";

export const metadata: Metadata = { title: "Billing" };

/** How many held visits show before "Show all". */
const HELD_SHOWN = 8;

const sum = (rows: BillingCenterMonth[], key: "lines" | "held" | "units" | "amountCents") => rows.reduce((s, r) => s + r[key], 0);

/** BILL-01, BILL-03, BILL-05, BILL-06: every Regional Center's worksheet for a month, what is held, and last month's payments. */
export default async function BillingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { lang } = await getWords();
  const [b, can] = await Promise.all([getBilling(raw.month), rights()]);
  const current = b.today.slice(0, 7);
  const tabs = monthTabs(current, BILLING_MONTH_TABS);
  if (!tabs.includes(b.month)) tabs.push(b.month);
  const href = (m: string) => (m === current ? "/billing" : `/billing?month=${m}`);
  const sheet = (id: string, m: string) => `/billing/${id}${m === current ? "" : `?month=${m}`}`;
  const allHeld = raw.held === "all";
  const ready = b.centers.filter((c) => c.state === "ready" && c.lines).length;

  const description = b.monthOver
    ? ready
      ? `${monthLabel(b.month)} has ended. Enter each worksheet in DDS eBilling, then mark it entered.`
      : `${monthLabel(b.month)} is entered in DDS eBilling. Record each payment when it arrives.`
    : `${monthLabel(b.month)} worksheets update as visits are approved. Enter each one in DDS eBilling after the month ends.`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Billing"
        description={description}
        actions={
          <>
            <Link href="/billing/private-pay" className="btn">
              <Building2 aria-hidden />
              Private pay invoices
            </Link>
            {can.payroll && (
              <Link href="/billing/payroll" className="btn">
                <Wallet aria-hidden />
                Payroll export
              </Link>
            )}
          </>
        }
      />

      <StatusTabs
        label="Month"
        tabs={tabs.map((m, i) => ({ label: i === 0 || m.slice(0, 4) !== current.slice(0, 4) ? monthLabel(m) : monthShort(m, lang), href: href(m), current: m === b.month }))}
      />

      {b.centers.length ? (
        <Card className="@container">
          <Table stack="xl">
            <thead>
              <tr>
                <th scope="col">Regional Center</th>
                <th scope="col" className="text-end">Lines</th>
                <th scope="col" className="text-end">Held</th>
                <th scope="col" className="hidden text-end @2xl:table-cell">Units</th>
                <th scope="col" className="text-end">Amount</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {b.centers.map((c) => {
                const s = centerState(c, lang);
                const setUp = !c.center.layoutChecked && !c.invoice;
                return (
                  <tr key={c.center.id}>
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={sheet(c.center.id, b.month)} className="link link-hover font-semibold">{c.center.name}</Link>
                        {c.center.shortName && <span className="text-sm text-secondary">{c.center.shortName}</span>}
                      </span>
                    </th>
                    <td data-label="Lines" className="text-end tabular-nums">{c.lines}</td>
                    <td data-label="Held" className={`text-end tabular-nums ${c.held ? "font-semibold text-error" : ""}`}>{c.held}</td>
                    <td data-label="Units" className="hidden text-end tabular-nums @2xl:table-cell">{unitsText(c.units)}</td>
                    <td data-label="Amount" className="text-end tabular-nums">{dollars(c.amountCents)}</td>
                    <td data-label="Status"><StateLabel text={s.text} tone={s.tone} /></td>
                    <td className="text-end">
                      <Link
                        href={setUp ? `/settings/regional-centers/${c.center.id}` : sheet(c.center.id, b.month)}
                        className="link link-primary text-sm font-semibold whitespace-nowrap"
                      >
                        {setUp ? "Set up" : c.state === "ready" && c.lines ? "Open and enter" : "Open worksheet"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{monthShort(b.month, lang)} total</th>
                <td data-label="Lines" className="text-end tabular-nums">{sum(b.centers, "lines")}</td>
                <td data-label="Held" className="text-end tabular-nums">{sum(b.centers, "held")}</td>
                <td data-label="Units" className="hidden text-end tabular-nums @2xl:table-cell">{unitsText(sum(b.centers, "units"))}</td>
                <td data-label="Amount" className="text-end tabular-nums">{dollars(sum(b.centers, "amountCents"))}</td>
                <td className="max-md:hidden" />
                <td className="max-md:hidden" />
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
              description="Add a Regional Center with its services and rates, and its worksheets appear here."
              actions={<Link href="/settings/regional-centers" className="btn">Go to Regional Centers</Link>}
            />
          </CardBody>
        </Card>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardBody className="gap-2">
            <Heading level={2} size={5}>Held visits ({b.held.length})</Heading>
            {b.held.length ? (
              <>
                <p className="text-sm text-secondary">These stay off the worksheet until they are fixed.</p>
                <HeldList items={allHeld ? b.held : b.held.slice(0, HELD_SHOWN)} showCenter />
                {b.held.length > HELD_SHOWN && (
                  <Link href={allHeld ? href(b.month) : `${href(b.month)}${b.month === current ? "?" : "&"}held=all`} scroll={false} className="link link-primary self-start text-sm font-semibold">
                    {allHeld ? "Show fewer" : `Show all ${b.held.length}`}
                  </Link>
                )}
              </>
            ) : (
              <p className="flex items-center gap-2 text-secondary">
                <CircleCheck aria-hidden className="size-4 text-success" />
                Every delivered visit this month is on a worksheet.
              </p>
            )}
          </CardBody>
        </Card>

        {b.previous.centers.length > 0 && (
          <Card>
            <CardBody className="gap-2">
              <Heading level={2} size={5}>{monthShort(b.previous.month, lang)}</Heading>
              <List>
                {b.previous.centers.map((c) => {
                  const s = centerState(c, lang, true);
                  const i = c.invoice;
                  return (
                    <ListRow key={c.center.id} className="flex-wrap items-start justify-between gap-x-4 gap-y-1 px-0 py-2.5">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <Link href={sheet(c.center.id, b.previous.month)} className="link link-hover font-semibold">{c.center.shortName ?? c.center.name}</Link>
                        <span className="text-sm text-secondary">
                          {i ? `Entered ${formatShortDay(i.enteredOn)}${i.enteredBy ? ` by ${i.enteredBy}` : ""} · ${dollars(i.amountCents)}` : `Not entered yet · ${dollars(c.amountCents)}`}
                        </span>
                      </span>
                      <StateLabel text={s.text} tone={s.tone} />
                    </ListRow>
                  );
                })}
              </List>
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
