import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Stats } from "@wizeworks/silicaui-react";
import { CLIENT_VISIT_RANGES } from "@tendline/contracts";
import { CalendarDays } from "@tendline/ui/icons";
import { Pager } from "@/components/pager";
import { formatShortDay } from "@/lib/format";
import { unitsText } from "@/lib/visits";
import { words } from "@/lib/words";
import { getClientVisits } from "../../data";
import { RangePills } from "../range-pills";
import { ClientVisitsTable } from "../visits-table";
import { readerToday } from "@/lib/zone";

export const metadata: Metadata = { title: "Client visits" };

const PAGE_SIZE = 25;

/** VISIT, CLIENT-01: the client's visits, newest first, for this authorization by default. */
export default async function ClientVisitsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const asked = CLIENT_VISIT_RANGES.find((r) => r === q.range);
  const list = await getClientVisits(id, asked, q.page);
  if (!list) notFound();
  const base = `/clients/${id}/visits`;
  const a = list.authorization;
  const unit = a?.unit ?? "15min";
  const ranges = CLIENT_VISIT_RANGES.filter((r) => r !== "authorization" || a);
  const label = (r: (typeof CLIENT_VISIT_RANGES)[number]) =>
    r === "authorization" && list.since && list.range === "authorization" ? `Since ${formatShortDay(list.since)} (this authorization)` : words.clientVisitRange[r];
  const period = list.since ? `since ${formatShortDay(list.since)}` : "in all";

  return (
    <div className="flex flex-col gap-4">
      <RangePills
        label="Period"
        options={ranges.map((r) => ({ label: label(r), href: r === ranges[0] ? base : `${base}?range=${r}`, current: r === list.range }))}
      />

      <Stats className="grid w-full grid-cols-2 bg-base-100 md:grid-flow-col md:grid-cols-none md:auto-cols-fr [&_.stat-value]:max-sm:text-2xl [&_.stat]:max-sm:px-4">
        <Stat>
          <StatTitle>Visits {period}</StatTitle>
          <StatValue className="tabular-nums">{list.summary.visits}</StatValue>
        </Stat>
        {a && list.range === "authorization" ? (
          <Stat>
            <StatTitle>Units used</StatTitle>
            <StatValue className="tabular-nums">{unitsText(a.unitsUsed, a.unit)}</StatValue>
            <StatDesc>Of {unitsText(a.unitsAuthorized, a.unit)}. Approved visits only</StatDesc>
          </Stat>
        ) : (
          <Stat>
            <StatTitle>Units on these visits</StatTitle>
            <StatValue className="tabular-nums">{unitsText(list.summary.units, unit)}</StatValue>
            <StatDesc>Including visits not yet approved</StatDesc>
          </Stat>
        )}
        <Stat>
          <StatTitle>Passed every check</StatTitle>
          <StatValue className="tabular-nums">{list.summary.verifiedFirstPass === null ? "None yet" : `${list.summary.verifiedFirstPass}%`}</StatValue>
          <StatDesc>Of visits checked out</StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Cancelled</StatTitle>
          <StatValue className="tabular-nums">{list.summary.cancelled}</StatValue>
        </Stat>
      </Stats>

      <div className="flex min-w-0 flex-col gap-3 @container">
        {list.items.length ? (
          <ClientVisitsTable visits={list.items} today={await readerToday()} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<CalendarDays aria-hidden />} title={`No visits ${period}`} description="Visits show here once their start time has passed." />
            </CardBody>
          </Card>
        )}
        <Pager page={list.page} pageSize={PAGE_SIZE} total={list.total} />
        {list.items.length > 0 && <p className="text-sm text-secondary">Times are when the consultant checked in and out. A visit with no check-in shows its booked start.</p>}
      </div>
    </div>
  );
}
