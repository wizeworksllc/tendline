import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import type { BillingCenterMonth, BillingHome } from "@tendline/contracts";
import { CircleCheck, Receipt, Wallet } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ActList } from "@/components/act-list";
import { RangeSelect } from "@/components/range-select";
import { StateLabel } from "@/components/state-label";
import { centerState, monthShort, previousMonthOf } from "@/lib/billing";
import type { Lang } from "@tendline/i18n";
import { getWords } from "@/lib/lang";
import { invoiceName, invoiceState } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getPayroll } from "./payroll/data";
import { getPrivatePay } from "./private-pay/data";
import { NewInvoiceDialog } from "./private-pay/dialogs";
import { getBillingHome } from "./data";
import { HeldList } from "./held-list";
import { sheetHref, todoLines, waitingText } from "./home";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.billing.title };
}

/** How many held visits and private-pay invoices show before "Show all" (list cap: the Billing home is not a list page). */
const SHOWN = 3;

const nextMonthOf = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

/**
 * BILL-01, BILL-03, BILL-05, BILL-06, BILL-07 (D-107): the Billing home. To do on
 * top, what is owed, every Regional Center by month, then the held visits and
 * the private-pay invoices still owed.
 */
export default async function BillingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const [{ lang, t, f }, can] = await Promise.all([getWords(), rights()]);
  const w = t.office.billing;
  const h = w.home;
  const [home, pay, payroll] = await Promise.all([getBillingHome(raw.to), getPrivatePay(), can.payroll ? getPayroll() : null]);
  const current = home.today.slice(0, 7);
  const now = home.months.find((m) => m.month === current) ?? null;
  const sum = (rows: BillingCenterMonth[], key: "lines" | "held" | "amountCents") => rows.reduce((s, r) => s + r[key], 0);
  const todo = todoLines(home, pay, payroll, { settings: can.settings }, lang);
  const waiting = waitingText(home, lang);
  const owed = pay.invoices.filter((i) => i.owedCents > 0);
  const allHeld = raw.held === "all";
  const lede = home.toEnter.length
    ? h.ledeEnter(f.month(home.toEnter.at(-1)!.month))
    : home.waiting.length
      ? h.ledeWaiting
      : h.ledeClear(monthShort(current, lang));
  const homeHref = (q: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1])).toString();
    return s ? `/billing?${s}` : "/billing";
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={w.title}
        description={lede}
        actions={
          <>
            {can.billing && pay.customers.length > 0 && <NewInvoiceDialog customers={pay.customers} />}
            {can.payroll && (
              <Link href="/billing/payroll" className="btn">
                <Wallet aria-hidden />
                {h.payroll}
              </Link>
            )}
          </>
        }
      />

      <ActList title={h.todo.title} lines={todo} />

      <StatStrip label={h.money}>
        <Stat>
          <StatTitle>{h.waitingCenters}</StatTitle>
          <StatValue className="tabular-nums">{f.money(waiting.cents)}</StatValue>
          <StatDesc>{waiting.text}</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>{h.waitingPrivate}</StatTitle>
          <StatValue className="tabular-nums">{f.money(pay.openCents)}</StatValue>
          <StatDesc>{h.invoices(owed.length)}</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>{h.overdue}</StatTitle>
          <StatValue className={`tabular-nums ${pay.overdueCents ? "text-error" : ""}`}>{f.money(pay.overdueCents)}</StatValue>
          <StatDesc>{pay.overdueCents ? h.invoices(owed.filter((i) => i.overdue).length) : h.overdueNone}</StatDesc>
        </Stat>
        {now && (
          <Stat>
            <StatTitle>{h.soFar(f.label(monthShort(current, lang)))}</StatTitle>
            <StatValue className="tabular-nums">{f.money(sum(now.centers, "amountCents"))}</StatValue>
            <StatDesc>{h.soFarText(sum(now.centers, "lines"), sum(now.centers, "held"))}</StatDesc>
          </Stat>
        )}
      </StatStrip>

      {home.months[0]?.centers.length ? (
        <MonthsGrid home={home} lang={lang} phoneMonth={raw.m} hrefFor={(to) => homeHref({ to: to === current ? undefined : to })} />
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Receipt aria-hidden />}
              title={w.emptyTitle}
              description={w.emptyText}
              actions={<Link href="/regional-centers" className="btn">{w.emptyAction}</Link>}
            />
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card id="held" className="scroll-mt-6">
          <CardBody className="gap-2">
            <Heading level={2} size={5}>{w.heldTitle(home.held.length)}</Heading>
            {home.held.length ? (
              <>
                <p className="text-sm text-secondary">{w.heldLede}</p>
                <HeldList items={allHeld ? home.held : home.held.slice(0, SHOWN)} names="full" showCenter />
                {home.held.length > SHOWN && (
                  <Link href={allHeld ? homeHref({ to: raw.to }) : `${homeHref({ to: raw.to, held: "all" })}#held`} scroll={false} className="link link-primary self-start text-sm font-semibold">
                    {allHeld ? w.showFewer : w.showAll(home.held.length)}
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

        <Card>
          <CardBody className="gap-2">
            <Heading level={2} size={5}>{h.privatePay.title}</Heading>
            <p className="text-sm text-secondary">{owed.length ? h.privatePay.lede(pay.drafts) : h.privatePay.none}</p>
            {owed.length > 0 && (
              <List>
                {owed.slice(0, SHOWN).map((i) => {
                  const s = invoiceState(i, lang);
                  return (
                    <ListRow key={i.id} className="row-link-host items-start justify-between gap-x-4 -mx-2 rounded-field px-2 py-2.5">
                      <span className="flex min-w-0 flex-col items-start gap-1">
                        <Link href={`/billing/private-pay/${i.id}`} className="link link-hover font-semibold row-link">{invoiceName(i, lang)}</Link>
                        <span className="text-sm text-secondary">{i.customer.name}</span>
                        <StateLabel {...s} />
                      </span>
                      <span className="flex-none font-semibold tabular-nums">{f.money(i.owedCents)}</span>
                    </ListRow>
                  );
                })}
              </List>
            )}
            <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-2">
              <Link href="/billing/private-pay" className="link link-primary text-sm font-semibold">{h.privatePay.invoices}</Link>
              <Link href="/billing/private-pay/customers" className="link link-primary text-sm font-semibold">{h.privatePay.customers}</Link>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

/**
 * Centers down, months across; each cell opens that worksheet. A grid read
 * across and down, so it stays a grid where it fits; narrower, it is one month
 * at a time, picked from a list.
 */
async function MonthsGrid({ home, lang, phoneMonth, hrefFor }: { home: BillingHome; lang: Lang; phoneMonth?: string; hrefFor: (to: string) => string }) {
  const { t, f } = await getWords();
  const w = t.office.billing;
  const g = w.home.grid;
  const current = home.today.slice(0, 7);
  const centers = home.months[0]!.centers.map((c) => c.center);
  const cell = (m: string, id: string) => home.months.find((x) => x.month === m)?.centers.find((c) => c.center.id === id) ?? null;
  const total = (m: string) => home.months.find((x) => x.month === m)!.centers.reduce((s, c) => s + c.amountCents, 0);
  const has = (c: BillingCenterMonth | null) => !!c && (c.lines > 0 || c.held > 0 || !!c.invoice);
  const label = (m: string) => f.label(m.slice(0, 4) === current.slice(0, 4) ? monthShort(m, lang) : f.month(m));
  // A phone shows one month: the one asked for, or the last ended month (the one with work), or this one.
  const months = home.months.map((m) => m.month);
  const one = phoneMonth && months.includes(phoneMonth) ? phoneMonth : (months.find((m) => m < current) ?? months[0]!);
  const earlier = previousMonthOf(home.months.at(-1)!.month);
  // Earlier and later move the grid by its whole width; later stops at this month.
  const ahead = months.reduce((m) => nextMonthOf(m), home.to);
  const later = home.to < current ? (ahead < current ? ahead : current) : null;
  const shown = (m: string, c: BillingCenterMonth | null) => {
    if (!has(c)) return <span className="text-secondary">{g.noVisits}</span>;
    const s = centerState(c!, lang);
    return (
      <span className="flex flex-col items-start gap-1">
        <Link href={sheetHref(c!.center.id, m, home.today)} className={`link link-hover tabular-nums ${m === one ? "font-semibold" : ""}`}>
          {f.money(c!.amountCents)}
        </Link>
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <StateLabel {...s} />
          {m === current && c!.held > 0 && <span className="text-sm text-secondary">{g.held(c!.held)}</span>}
        </span>
      </span>
    );
  };

  return (
    <Card className="card-table @container" aria-labelledby="billing-months">
      <CardBody className="gap-1 pb-3">
        <Heading level={2} size={5} id="billing-months">{g.title}</Heading>
        <p className="text-sm text-secondary">{g.lede}</p>
      </CardBody>

      {/* Wide: the grid. A fixed table: centers down, months across (FIXED_TABLES). */}
      <div className="hidden @4xl:block">
        <Table size="sm" className="table-fixed">
          <thead>
            <tr>
              <th scope="col" className="w-1/4">{w.center}</th>
              {months.map((m) => (
                <th key={m} scope="col">
                  {label(m)}
                  {m === current && <span className="block text-xs font-normal text-secondary">{g.soFar}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {centers.map((c) => (
              <tr key={c.id}>
                <th scope="row" className="align-top font-normal">
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">{c.shortName ?? c.name}</span>
                    {c.shortName && <span className="text-sm text-secondary">{c.name}</span>}
                  </span>
                </th>
                {months.map((m) => (
                  <td key={m} className="align-top">{shown(m, cell(m, c.id))}</td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{g.total}</th>
              {months.map((m) => (
                <td key={m} className="tabular-nums">{f.money(total(m))}</td>
              ))}
            </tr>
          </tfoot>
        </Table>
      </div>

      {/* Narrow: one month, picked from a list. */}
      <div className="flex flex-col gap-2 @4xl:hidden">
        <div className="px-4">
          <RangeSelect label={w.month} param="m" value={one} fallback={one} options={months.map((m) => ({ value: m, label: f.label(f.month(m)) }))} />
        </div>
        <List>
          {centers.map((c) => {
            const x = cell(one, c.id);
            const s = has(x) ? centerState(x!, lang) : null;
            return (
              <ListRow key={c.id} className="row-link-host items-center justify-between gap-3 px-4 py-2.5">
                <span className="flex min-w-0 flex-col gap-1">
                  {s ? (
                    <Link href={sheetHref(c.id, one, home.today)} className="link link-hover font-semibold row-link">{c.shortName ?? c.name}</Link>
                  ) : (
                    <span className="font-semibold">{c.shortName ?? c.name}</span>
                  )}
                  {s ? <StateLabel {...s} /> : <span className="text-sm text-secondary">{g.noVisits}</span>}
                </span>
                {s && <span className="flex-none font-semibold tabular-nums">{f.money(x!.amountCents)}</span>}
              </ListRow>
            );
          })}
          <ListRow className="justify-between gap-3 bg-base-200 px-4 py-2.5 font-semibold">
            <span>{g.total}</span>
            <span className="tabular-nums">{f.money(total(one))}</span>
          </ListRow>
        </List>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-base-200 px-5 py-3">
        <Link href={hrefFor(earlier)} className="link link-primary text-sm font-semibold">{g.earlier}</Link>
        {later && <Link href={hrefFor(later)} className="link link-primary text-sm font-semibold">{g.later}</Link>}
        <Link href="/regional-centers" className="link link-primary text-sm font-semibold">{g.centers}</Link>
      </div>
    </Card>
  );
}
