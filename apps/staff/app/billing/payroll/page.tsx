import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { CalendarRange, Download, Wallet } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { listSize, listSort, pageRows, sortRows } from "@tendline/contracts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { ListFoot, ListTiles, SortHead } from "@/components/list-parts";
import { HomePanel, HomePanels, HomeRow, HomeRows, HomeTodo, TODO_ICON, TodoLink, todoAll, type TodoItem } from "@/components/home-parts";
import { StateLabel } from "@/components/state-label";
import { dollars, tileDollars } from "@/lib/format";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { hasEnded, hoursText, milesText, periodLabel, periodState } from "@/lib/payroll";
import { rights } from "@/lib/rights";
import { checkItems } from "./checklist";
import { getPayroll } from "./data";
import { ExportButton, NewPeriodDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.payroll.title };
}

/** D-159: what the exported periods can be sorted by. */
const SORTS = ["period", "staff", "visits", "hours", "miles", "mileage", "exported"] as const; // slop-ok: the columns of this one table
type PeriodSort = (typeof SORTS)[number];
const SORT_START = "-period";

/**
 * PAY-01, PAY-02 (D-108): the period to export on top, the other open ones, then every exported one with its file.
 * D-132, the home page standard: the period's buttons are the header's, what is left before it exports is To do, its
 * four main numbers open it, and the open periods are a panel. The exported periods keep their table here: no other
 * page lists them.
 */
export default async function PayrollPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [p, can, raw] = await Promise.all([getPayroll(), rights(), searchParams]);
  const { lang, t, f } = await getWords();
  const w = t.office.payroll;
  const h = w.home;
  const pw = t.office.period;

  if (!p.periods.length) {
    return (
      <div className="flex flex-col gap-page">
        <Breadcrumb>
          <li><Link href="/billing">{t.office.billing.title}</Link></li>
          <li><span aria-current="page">{w.title}</span></li>
        </Breadcrumb>
        <PageHeader title={w.title} description={h.lede} actions={<SetUp page="payroll" />} />
        <Card>
          <CardBody>
            <EmptyState
              icon={<Wallet aria-hidden />}
              title={w.emptyTitle}
              description={w.emptyText}
              actions={can.payroll && <NewPeriodDialog startsOn={p.next.startsOn} endsOn={p.next.endsOn} primary />}
            />
          </CardBody>
        </Card>
      </div>
    );
  }

  const x = p.toExport;
  const label = x ? periodLabel(x, lang) : "";
  const checks = x ? checkItems(x, t) : [];
  const left = checks.filter((c) => !c.done);
  const periodHref = x ? `/billing/payroll/${x.id}` : "";
  // To do: each check still to clear, then the export itself once nothing is left.
  const todo: TodoItem[] = left.map((c) => ({
    id: c.key,
    what: c.title,
    why: c.text,
    tone: "warning",
    icon: TODO_ICON.warning,
    action: c.link ? <TodoLink href={c.link.href}>{c.link.label}</TodoLink> : null,
  }));
  if (x && !left.length) {
    todo.push({
      id: "export",
      what: label,
      why: t.office.billing.home.todo.payrollText(label, x.staff, hoursText(x.hours)),
      tone: "waiting",
      icon: TODO_ICON.waiting,
      action: <TodoLink href={periodHref}>{t.office.billing.home.todo.export}</TodoLink>,
    });
  }

  // Open periods other than the one to export: one that has ended waits its turn; the one holding today fills up.
  const open = p.periods.filter((o) => o.status === "open" && o.id !== x?.id).reverse();
  const periods = x ? [x, ...open] : open;
  const exported = p.periods.filter((e) => e.status === "exported");
  // D-159: one page of them, the newest first.
  const shown = pageRows(
    sortRows(exported, listSort(raw.sort, SORTS, SORT_START), { period: (e) => e.startsOn, staff: (e) => e.staff, visits: (e) => e.visits, hours: (e) => e.hours, miles: (e) => e.miles, mileage: (e) => e.mileageCents, exported: (e) => e.exportedOn }),
    raw.page,
    listSize(raw.size),
  );
  const columns: Record<PeriodSort, SortColumn<PeriodSort>> = {
    period: { key: "period", label: w.period, holds: "date" },
    staff: { key: "staff", label: w.staff, holds: "number" },
    visits: { key: "visits", label: w.visits, holds: "number" },
    hours: { key: "hours", label: w.hours, holds: "number" },
    miles: { key: "miles", label: w.miles, holds: "number" },
    mileage: { key: "mileage", label: w.mileage, holds: "number" },
    exported: { key: "exported", label: t.shared.payroll.exported, holds: "date" },
  };
  const head = (key: PeriodSort, className?: string) => <SortHead column={columns[key]} start={SORT_START} {...(className ? { className } : {})} />;

  return (
    <div className="flex flex-col gap-page">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
      <PageHeader
        title={w.title}
        description={h.lede}
        actions={
            <>
              <SetUp page="payroll" />
              {x && <Link href={periodHref} className="btn">{h.openPeriod}</Link>}
              {x && can.payroll && x.staff > 0 && x.unratedMiles === 0 && (
                <ExportButton id={x.id} label={label} people={pw.people(x.staff)} visits={`${pw.visits(x.visits)}${x.sessions ? `, ${pw.sessions(x.sessions)}` : ""}`} hours={pw.hours(hoursText(x.hours))} waiting={x.waiting} />
              )}
            </>
        }
      />

      <HomeTodo items={todo} total={todo.length} allHref={todoAll("/billing/payroll")} expanded={raw.todo === "all"} words={t.shared.home} />

      {x && (
        // The period to export in four numbers; each opens its page, with the people behind them.
        <ListTiles
          label={label}
          tiles={[
            { key: "hours", label: w.hours, value: hoursText(x.hours), sub: label, tone: "main", href: periodHref },
            { key: "staff", label: w.staff, value: x.staff, tone: "step", href: periodHref },
            { key: "visits", label: w.visits, value: x.visits, tone: "step", href: periodHref },
            { key: "mileage", label: w.mileage, value: tileDollars(x.mileageCents), tone: "approved", empty: !x.mileageCents, href: periodHref },
          ]}
        />
      )}

      {periods.length > 0 && (
        <HomePanels>
          <HomePanel title={h.open} icon={<CalendarRange />} count={periods.length}>
            <HomeRows>
              {periods.map((o) => {
                const ended = hasEnded(o, p.today);
                return (
                  <HomeRow
                    key={o.id}
                    href={`/billing/payroll/${o.id}`}
                    title={periodLabel(o, lang)}
                    line={ended ? h.ended(f.date(o.endsOn)) : h.soFar(pw.people(o.staff), pw.visits(o.visits), pw.hours(hoursText(o.hours)))}
                    end={<StateLabel {...periodState(o, p.today, lang, o.id === x?.id ? left.length : 0)} />}
                  />
                );
              })}
            </HomeRows>
          </HomePanel>
        </HomePanels>
      )}

      <Card className="@container">
        <CardBody className="gap-1 pb-0">
          <Heading level={2} size={5}>{h.exported}</Heading>
          <p className="text-sm text-secondary">{exported.length ? h.exportedText : h.noneExported}</p>
        </CardBody>
        {exported.length > 0 && (
          // Below 56rem the people and miles are left out so the file button stays in view; the period page has both.
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.caption}</caption>
            <thead>
              <tr>
                {head("period")}
                {head("staff", "hidden text-end @4xl:table-cell")}
                {head("visits", "text-end")}
                {head("hours", "text-end")}
                {head("miles", "hidden text-end @4xl:table-cell")}
                {head("mileage", "text-end")}
                {head("exported")}
                <th scope="col"><span className="sr-only">{pw.download}</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.items.map((e) => {
                const name = periodLabel(e, lang);
                return (
                  <tr key={e.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <Link href={`/billing/payroll/${e.id}`} className="link link-hover font-semibold @lg:whitespace-nowrap row-link">{name}</Link>
                    </th>
                    <td data-label={w.staff} className="hidden text-end tabular-nums @4xl:table-cell">{e.staff}</td>
                    <td data-label={w.visits} className="text-end tabular-nums">{e.visits}</td>
                    <td data-label={w.hours} className="text-end tabular-nums">{hoursText(e.hours)}</td>
                    <td data-label={w.miles} className="hidden text-end tabular-nums @4xl:table-cell">{milesText(e.miles)}</td>
                    <td data-label={w.mileage} className="text-end tabular-nums">{dollars(e.mileageCents)}</td>
                    <td>
                      <StateLabel text={t.shared.payroll.exported} tone="ok" note={h.exportedBy(f.dateShort(e.exportedOn!), e.exportedBy?.name ?? null)} />
                    </td>
                    <td className="text-end">
                      <a href={`/billing/payroll/${e.id}/file`} download className="btn btn-square btn-sm row-link-over" aria-label={h.download(name)} title={pw.download}>
                        <Download aria-hidden />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        {exported.length > 0 && <ListFoot page={shown.page} total={shown.total} />}
        {can.settings && (
          <CardBody className="pt-3">
            <Link href="/settings/payroll-file" className="link link-primary self-start text-sm font-semibold">{h.fileSettings}</Link>
          </CardBody>
        )}
      </Card>
    </div>
  );
}
