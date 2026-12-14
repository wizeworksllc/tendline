import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { BILLING_MONTH_TABS, type BillingCenterMonth } from "@tendline/contracts";
import { Building2, CircleCheck, Receipt, Wallet } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { centerState, monthShort, monthTabs, previousMonthOf } from "@/lib/billing";
import { dollars } from "@/lib/format";
import { rights } from "@/lib/rights";
import { getBilling } from "./data";
import { HeldList } from "./held-list";
import { getWords } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.billing.title };
}

/** How many held visits show before "Show all" (list cap: Billing is not a list page). */
const HELD_SHOWN = 3;

const sum = (rows: BillingCenterMonth[], key: "lines" | "held" | "units" | "amountCents") => rows.reduce((s, r) => s + r[key], 0);

/** BILL-01, BILL-03, BILL-05, BILL-06: every Regional Center's worksheet for a month, what is held, and last month's payments. */
export default async function BillingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const { lang, t, f } = await getWords();
  const w = t.office.billing;
  const [b, can] = await Promise.all([getBilling(raw.month), rights()]);
  const current = b.today.slice(0, 7);
  const tabs = monthTabs(current, BILLING_MONTH_TABS);
  if (!tabs.includes(b.month)) tabs.push(b.month);
  const href = (m: string) => (m === current ? "/billing" : `/billing?month=${m}`);
  const sheet = (id: string, m: string) => `/billing/${id}${m === current ? "" : `?month=${m}`}`;
  const allHeld = raw.held === "all";
  const ready = b.centers.filter((c) => c.state === "ready" && c.lines).length;
  // Last month's held visits stay listed until that month is entered (NAV-06), so the list matches the sidebar count.
  const earlier = b.held.some((h) => h.day < `${b.month}-01`);
  const setUpAny = b.centers.some((c) => !c.center.layoutChecked && !c.invoice && can.settings);

  const description = b.monthOver
    ? ready
      ? w.endedEnter(f.month(b.month))
      : w.enteredRecord(f.month(b.month))
    : w.updating(f.month(b.month));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={w.title}
        description={description}
        actions={
          <>
            <Link href="/billing/private-pay" className="btn">
              <Building2 aria-hidden />
              {w.privatePay}
            </Link>
            {can.payroll && (
              <Link href="/billing/payroll" className="btn">
                <Wallet aria-hidden />
                {w.payroll}
              </Link>
            )}
          </>
        }
      />

      <StatusTabs
        label={w.month}
        tabs={tabs.map((m, i) => ({ label: f.label(i === 0 || m.slice(0, 4) !== current.slice(0, 4) ? f.month(m) : monthShort(m, lang)), href: href(m), current: m === b.month }))}
      />

      {b.centers.length ? (
        <Card className="@container">
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.center}</th>
                <th scope="col" className="text-end">{w.lines}</th>
                <th scope="col" className="text-end">{w.held}</th>
                <th scope="col" className="hidden text-end @2xl:table-cell">{w.units}</th>
                <th scope="col" className="text-end">{w.amount}</th>
                <th scope="col" className="hidden @4xl:table-cell">{w.status}</th>
                {setUpAny && <th scope="col"><span className="sr-only">{w.actions}</span></th>}
              </tr>
            </thead>
            <tbody>
              {b.centers.map((c) => {
                const s = centerState(c, lang);
                // Only someone who may change settings is sent to set the center up; Billing opens the worksheet, which says what is missing.
                const setUp = !c.center.layoutChecked && !c.invoice && can.settings;
                // D-64: the whole row opens the worksheet; a center still to set up also has "Set up", on top of the row.
                return (
                  <tr key={c.center.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={sheet(c.center.id, b.month)} className="link link-hover font-semibold row-link">{c.center.name}</Link>
                        {c.center.shortName && <span className="text-sm text-secondary">{c.center.shortName}</span>}
                        {/* Narrower than a full table: the state sits under the name instead of squeezing every column. */}
                        <span className="mt-1 self-start whitespace-nowrap @4xl:hidden"><StateLabel {...s} /></span>
                      </span>
                    </th>
                    <td data-label={w.lines} className="text-end tabular-nums">{c.lines}</td>
                    <td data-label={w.held} className={`text-end tabular-nums ${c.held ? "font-semibold text-error" : ""}`}>{c.held}</td>
                    <td data-label={w.units} className="hidden text-end tabular-nums @2xl:table-cell">{f.number(c.units, 2)}</td>
                    <td data-label={w.amount} className="text-end tabular-nums">{dollars(c.amountCents)}</td>
                    <td data-label={w.status} className="hidden @4xl:table-cell"><StateLabel {...s} /></td>
                    {setUpAny && (
                      <td className="text-end">
                        {setUp && (
                          <Link
                            href={`/settings/regional-centers/${c.center.id}`}
                            className="link link-primary row-link-over inline-flex min-h-11 items-center text-sm font-semibold whitespace-nowrap @xl:min-h-0"
                          >
                            {w.setUp}
                          </Link>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{w.total(monthShort(b.month, lang))}</th>
                <td data-label={w.lines} className="text-end tabular-nums">{sum(b.centers, "lines")}</td>
                <td data-label={w.held} className="text-end tabular-nums">{sum(b.centers, "held")}</td>
                <td data-label={w.units} className="hidden text-end tabular-nums @2xl:table-cell">{f.number(sum(b.centers, "units"), 2)}</td>
                <td data-label={w.amount} className="text-end tabular-nums">{dollars(sum(b.centers, "amountCents"))}</td>
                <td className="hidden @4xl:table-cell" />
                {setUpAny && <td className="@max-xl:hidden" />}
              </tr>
            </tfoot>
          </Table>
        </Card>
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

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardBody className="gap-2">
            <Heading level={2} size={5}>{w.heldTitle(b.held.length)}</Heading>
            {b.held.length ? (
              <>
                <p className="text-sm text-secondary">{earlier ? w.heldLedeEarlier(f.month(previousMonthOf(b.month))) : w.heldLede}</p>
                <HeldList items={allHeld ? b.held : b.held.slice(0, HELD_SHOWN)} names="full" showCenter />
                {b.held.length > HELD_SHOWN && (
                  <Link href={allHeld ? href(b.month) : `${href(b.month)}${b.month === current ? "?" : "&"}held=all`} scroll={false} className="link link-primary self-start text-sm font-semibold">
                    {allHeld ? w.showFewer : w.showAll(b.held.length)}
                  </Link>
                )}
              </>
            ) : (
              <p className="flex items-center gap-2 text-secondary">
                <CircleCheck aria-hidden className="size-4 text-success" />
                {w.allOnSheet}
              </p>
            )}
          </CardBody>
        </Card>

        {b.previous.centers.length > 0 && (
          <Card>
            <CardBody className="gap-2">
              <Heading level={2} size={5}>{f.label(monthShort(b.previous.month, lang))}</Heading>
              <List>
                {b.previous.centers.map((c) => {
                  const s = centerState(c, lang, true);
                  const i = c.invoice;
                  return (
                    <ListRow key={c.center.id} className="row-link-host flex-wrap items-start justify-between gap-x-4 gap-y-1 -mx-2 rounded-field px-2 py-2.5">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <Link href={sheet(c.center.id, b.previous.month)} className="link link-hover font-semibold row-link">{c.center.shortName ?? c.center.name}</Link>
                        <span className="text-sm text-secondary">
                          {i ? w.entered(f.dateShort(i.enteredOn), i.enteredBy, dollars(i.amountCents)) : w.notEntered(dollars(c.amountCents))}
                        </span>
                      </span>
                      <StateLabel {...s} />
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
