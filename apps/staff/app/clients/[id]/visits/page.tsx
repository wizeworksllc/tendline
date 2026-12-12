import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Stats } from "@wizeworks/silicaui-react";
import { CLIENT_VISIT_RANGES, roleCan } from "@tendline/contracts";
import { CalendarDays } from "@tendline/ui/icons";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { getClientVisits } from "../../data";
import { RangePills } from "../range-pills";
import { ClientVisitsTable } from "../visits-table";
import { readerToday } from "@/lib/zone";
import { currentUser } from "@/lib/session";
import { ExportLink } from "@/app/visits/export-link";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.visits.pageTitle };
}

const PAGE_SIZE = 25;

/** VISIT, CLIENT-01: the client's visits, newest first, for this authorization by default. VISIT-01: the period as a spreadsheet. */
export default async function ClientVisitsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { t, terms, f } = await getWords();
  const w = t.clients.visits;
  const asked = CLIENT_VISIT_RANGES.find((r) => r === q.range);
  const list = await getClientVisits(id, asked, q.page);
  if (!list) notFound();
  const base = `/clients/${id}/visits`;
  const a = list.authorization;
  const unit = a?.unit ?? "15min";
  const ranges = CLIENT_VISIT_RANGES.filter((r) => r !== "authorization" || a);
  const label = (r: (typeof CLIENT_VISIT_RANGES)[number]) =>
    r === "authorization" && list.since && list.range === "authorization" ? w.sinceAuth(f.dateShort(list.since)) : terms.clientVisitRange[r];
  const since = list.since ? f.dateShort(list.since) : null;
  // The export is the visits list's, so it needs what that one needs (VISIT-01).
  const canExport = roleCan((await currentUser())?.roles ?? [], "dashboards", "read") && list.summary.visits > 0;
  const exportHref = `/visits/export?client=${encodeURIComponent(id)}${list.since ? `&from=${list.since}` : ""}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <RangePills
          label={w.period}
          options={ranges.map((r) => ({ label: label(r), href: r === ranges[0] ? base : `${base}?range=${r}`, current: r === list.range }))}
        />
        {canExport && <ExportLink href={exportHref} label={w.export} />}
      </div>

      <Stats className="grid w-full grid-cols-2 bg-base-100 md:grid-flow-col md:grid-cols-none md:auto-cols-fr [&_.stat-value]:max-sm:text-2xl [&_.stat]:max-sm:px-4">
        <Stat>
          <StatTitle>{w.visits(since)}</StatTitle>
          <StatValue className="tabular-nums">{list.summary.visits}</StatValue>
        </Stat>
        {a && list.range === "authorization" ? (
          <Stat>
            <StatTitle>{w.unitsUsed}</StatTitle>
            <StatValue className="tabular-nums">{f.units(a.unitsUsed, a.unit)}</StatValue>
            <StatDesc>{w.unitsOf(f.units(a.unitsAuthorized, a.unit))}</StatDesc>
          </Stat>
        ) : (
          <Stat>
            <StatTitle>{w.unitsOnThese}</StatTitle>
            <StatValue className="tabular-nums">{f.units(list.summary.units, unit)}</StatValue>
            <StatDesc>{w.including}</StatDesc>
          </Stat>
        )}
        <Stat>
          <StatTitle>{w.passed}</StatTitle>
          <StatValue className="tabular-nums">{list.summary.verifiedFirstPass === null ? w.noneYet : `${list.summary.verifiedFirstPass}%`}</StatValue>
          <StatDesc>{w.ofCheckedOut}</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>{w.missed}</StatTitle>
          <StatValue className="tabular-nums">{list.summary.missed}</StatValue>
          <StatDesc>{w.andCancelled(list.summary.cancelled)}</StatDesc>
        </Stat>
      </Stats>

      <div className="flex min-w-0 flex-col gap-3 @container">
        {list.items.length ? (
          <ClientVisitsTable visits={list.items} today={await readerToday()} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<CalendarDays aria-hidden />} title={w.none(since)} description={w.noneText} />
            </CardBody>
          </Card>
        )}
        <Pager page={list.page} pageSize={PAGE_SIZE} total={list.total} />
        {list.items.length > 0 && <p className="text-sm text-secondary">{w.footnote}</p>}
      </div>
    </div>
  );
}
