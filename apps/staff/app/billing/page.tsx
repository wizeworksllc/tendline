import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import type { BillingCenterMonth, BillingHome } from "@tendline/contracts";
import { CircleAlert, Receipt, Wallet } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import { ListTiles } from "@/components/list-parts";
import { HomePanel, HomePanels, HomeRow, HomeRows, HomeTodo, PANEL_ROWS, PanelEmpty, PanelLink, todoAll, todoFrom } from "@/components/home-parts";
import { RangeSelect } from "@/components/range-select";
import { StateLabel } from "@/components/state-label";
import { centerState, heldDetail, monthShort, previousMonthOf } from "@/lib/billing";
import type { Lang } from "@tendline/i18n";
import { tileDollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { invoiceName, invoiceState } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getPayroll } from "./payroll/data";
import { getPrivatePay } from "./private-pay/data";
import { NewInvoiceDialog } from "./private-pay/dialogs";
import { getBillingHome } from "./data";
import { paidShort, sheetHref, todoLines, waitingText } from "./home";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.billing.title };
}

const nextMonthOf = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

/**
 * BILL-01, BILL-03, BILL-05, BILL-06, BILL-07 (D-107): the Billing home. To do on
 * top, what is owed, the held visits and the private-pay invoices still owed,
 * then every Regional Center by month.
 * D-132, the home page standard. The months grid stays a grid: it is read across
 * and down, and no other page holds it.
 */
export default async function BillingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const [{ lang, t, f }, can] = await Promise.all([getWords(), rights()]);
  const may = { approve: can.approve, visits: can.see.visits, authorizations: can.authorizations, settings: can.settings };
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
  const short = paidShort(home, pay, lang);
  // The Regional Center numbers open the months grid; with no center yet, Regional Centers.
  const gridHref = home.months[0]?.centers.length ? "#months" : "/regional-centers";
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
    <div className="flex flex-col gap-page">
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

      <PageAlerts name="billing" groups={[{ key: "short", title: h.short.title(short.length), short: h.short.brief(short.length), tone: "warning", ids: short.map((x) => x.id), items: short.map(({ href, ...x }) => ({ ...x, act: { label: t.shared.index.open, href } })) }]} />

      <HomeTodo
        items={todoFrom(todo, (x) => (x.key.startsWith("overdue-") ? "error" : x.key.startsWith("payroll-") || x.key.startsWith("draft-") ? "waiting" : "warning"))}
        total={todo.length}
        allHref={todoAll("/billing", { to: raw.to, held: raw.held })}
        expanded={raw.todo === "all"}
        words={t.shared.home}
      />

      {/* D-132, D-159: each number opens what it counts: the months grid, or the private-pay invoices. */}
      <ListTiles
        label={h.money}
        tiles={[
          { key: "centers", label: h.waitingCenters, value: tileDollars(waiting.cents), sub: waiting.text, tone: "main", href: gridHref },
          { key: "private", label: h.waitingPrivate, value: tileDollars(pay.openCents), sub: h.invoices(owed.length), tone: "step", empty: !pay.openCents, href: "/billing/private-pay" },
          { key: "overdue", label: h.overdue, value: tileDollars(pay.overdueCents), sub: pay.overdueCents ? h.invoices(owed.filter((i) => i.overdue).length) : h.overdueNone, tone: "over", empty: !pay.overdueCents, href: "/billing/private-pay?view=overdue#invoices" },
          ...(now
            ? [{ key: "month", label: h.soFar(f.label(monthShort(current, lang))), value: tileDollars(sum(now.centers, "amountCents")), sub: h.soFarText(sum(now.centers, "lines"), sum(now.centers, "held")), tone: "approved" as const, empty: !sum(now.centers, "amountCents"), href: gridHref }]
            : []),
        ]}
      />

      <HomePanels>
        <HomePanel
          id="held"
          title={w.heldPanel}
          icon={<CircleAlert />}
          count={home.held.length}
          all={!allHeld && home.held.length > PANEL_ROWS ? { href: `${homeHref({ to: raw.to, held: "all" })}#held`, label: t.shared.home.seeAll(home.held.length) } : null}
        >
          {home.held.length ? (
            <HomeRows>
              {(allHeld ? home.held : home.held.slice(0, PANEL_ROWS)).map((x) => {
                const d = heldDetail(x, lang, "full", may);
                return (
                  <HomeRow
                    key={`${x.visitId}-${x.reason}`}
                    href={d.href}
                    title={d.title}
                    line={`${x.center.shortName ?? x.center.name} · ${d.text}`}
                    end={d.action ? <span className="text-sm font-semibold text-primary">{d.action}</span> : undefined}
                  />
                );
              })}
            </HomeRows>
          ) : (
            <PanelEmpty>{w.allOnSheet}</PanelEmpty>
          )}
        </HomePanel>

        <HomePanel
          title={h.privatePay.title}
          icon={<Receipt />}
          count={owed.length}
          all={owed.length > PANEL_ROWS ? { href: "/billing/private-pay", label: t.shared.home.seeAll(owed.length) } : null}
          more={
            <>
              {owed.length <= PANEL_ROWS && <PanelLink href="/billing/private-pay">{h.privatePay.invoices}</PanelLink>}
              <PanelLink href="/billing/private-pay/customers">{h.privatePay.customers}</PanelLink>
            </>
          }
        >
          {owed.length ? (
            <HomeRows>
              {owed.slice(0, PANEL_ROWS).map((i) => (
                <HomeRow
                  key={i.id}
                  href={`/billing/private-pay/${i.id}`}
                  title={invoiceName(i, lang)}
                  line={i.customer.name}
                  end={
                    <>
                      <StateLabel {...invoiceState(i, lang)} />
                      <span className="font-semibold tabular-nums">{f.money(i.owedCents)}</span>
                    </>
                  }
                />
              ))}
            </HomeRows>
          ) : (
            <PanelEmpty>{h.privatePay.none}</PanelEmpty>
          )}
        </HomePanel>
      </HomePanels>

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
    <Card id="months" className="@container scroll-mt-6" aria-labelledby="billing-months">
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
