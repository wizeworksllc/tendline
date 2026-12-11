import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { VISIT_RANGE_PAGE, VISIT_RANGE_QUERY, VISIT_VIEWS, type VisitRangeQuery } from "@tendline/contracts";
import { Download, MapPin } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusTabs } from "@/components/status-tabs";
import { formatShortDay } from "@/lib/format";
import { duration } from "@/lib/visits";
import { words } from "@/lib/words";
import { rangeVisits, visitOptions } from "../data";
import { ScheduleVisitDialog } from "../dialogs";
import { LayoutSwitch } from "../layout-switch";
import { VisitsTable } from "../visits-table";
import { RangeToolbar } from "./range-toolbar";

export const metadata: Metadata = { title: "Visits list" };

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** VISIT-01, PAY: every visit in a period, for checking a pay period or a month, with an export. */
export default async function VisitsListPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: VisitRangeQuery = Object.fromEntries(VISIT_RANGE_QUERY.map((k) => [k, raw[k] || undefined]));
  const [result, options] = await Promise.all([rangeVisits(f), visitOptions()]);

  if ("error" in result) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Visits" description="Every visit in a period." />
        <Alert color="error" variant="soft" role="alert">
          {result.error}. <Link href="/visits/list" className="link">Show this month</Link>
        </Alert>
      </div>
    );
  }

  const { from, to, today, items, counts, totals, total, page } = result;
  const view = VISIT_VIEWS.find((v) => v === f.view) ?? "all";
  const person = options.staff.find((s) => s.id === f.staff);
  const query = (changes: Partial<VisitRangeQuery>) => {
    const next = { ...f, ...changes };
    return new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
  };
  const href = (changes: Partial<VisitRangeQuery>) => {
    const q = query({ ...changes, page: undefined });
    return `/visits/list${q ? `?${q}` : ""}`;
  };
  const period = `${formatShortDay(from)} to ${formatShortDay(to)}`;
  const summary = counts.all
    ? [
        `${period}: ${plural(counts.all, "visit", "visits")}${person ? ` for ${person.name}` : ""}.`,
        counts.done ? `${counts.done.toLocaleString("en-US")} done.` : "",
        view === "all" && totals.minutes ? `${duration(totals.minutes)} delivered.` : "",
      ]
        .filter(Boolean)
        .join(" ")
    : `${period}: no visits${person ? ` for ${person.name}` : ""}.`;
  const exportHref = `/visits/export?${query({ from, to, page: undefined })}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Visits" description={summary} actions={<ScheduleVisitDialog options={options} day={today} staffId={f.staff} />} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <RangeToolbar from={from} to={to} today={today} staff={options.staff} />
        <div className="flex flex-wrap items-center gap-2">
          {total > 0 && (
            <a href={exportHref} className="btn btn-ghost" download>
              <Download aria-hidden /> Export
            </a>
          )}
          <LayoutSwitch current="list" dayHref="/visits" weekHref="/visits/week" listHref={href({})} />
        </div>
      </div>

      <StatusTabs
        label="Visits shown"
        tabs={VISIT_VIEWS.map((v) => ({
          label: words.visitView[v],
          href: href({ view: v === "all" ? undefined : v }),
          count: counts[v],
          current: v === view,
        }))}
      />

      {items.length ? (
        <div className="@container flex flex-col gap-3">
          <VisitsTable visits={items} withDate />
          <p className="flex flex-wrap justify-end gap-x-4 text-sm" aria-label="Totals for the period">
            <span><span className="text-secondary">Visits</span> <span className="font-semibold tabular-nums">{total}</span></span>
            {totals.units > 0 && <span><span className="text-secondary">Units</span> <span className="font-semibold tabular-nums">{totals.units}</span></span>}
            {totals.minutes > 0 && <span><span className="text-secondary">Time delivered</span> <span className="font-semibold tabular-nums">{duration(totals.minutes)}</span></span>}
          </p>
          <Pager page={page} pageSize={VISIT_RANGE_PAGE} total={total} />
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<MapPin aria-hidden />}
              title={view === "all" ? `No visits from ${period}` : `No visits under ${words.visitView[view].toLowerCase()}`}
              description={view === "all" ? "Choose a longer period, or another person." : words.visitViewEmpty[view]}
              actions={
                view !== "all" ? (
                  <Link href={href({ view: undefined })} className="btn">Show all visits</Link>
                ) : f.staff ? (
                  <Link href={href({ staff: undefined })} className="btn">Show everyone</Link>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      )}

      <p className="max-w-prose text-sm text-secondary">
        The export holds client names for payroll and billing checks. Each export is recorded in the audit log.
      </p>
    </div>
  );
}
