import { CLIENT_SERVICES, MY_VISIT_VIEWS, type MyVisits, type ServiceLogAttention } from "@tendline/contracts";
import { listPageWords, usageWords } from "@tendline/i18n";
import { ArrivalToast } from "@tendline/ui/alerts";
import type { BarPeriod } from "@tendline/ui/filter-bar";
import { monthAsked } from "@tendline/ui/filter-months";
import type { IndexFilter } from "@tendline/ui/index-filters";
import { findPeopleForBar } from "@/app/visits/actions";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters } from "@/components/list-parts";
import { LogNotices } from "@/components/service-logs/usage";
import { addDays, dayParam, mondayOf, monthEnd, monthStart, monthStep } from "@/lib/days";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { lookHref, uuidParam } from "@/lib/visits";
import { readerNow } from "@/lib/zone";
import { AddVisitLink } from "./add-visit-link";
import { DaysOff, Events, Month, Week } from "./calendar-views";
import { getDays, viewOf, type Booked, type Days } from "./calendar-data";
import { LookButtons } from "./look-buttons";

export type CalendarAsked = Record<string, string | undefined>;

/** Months the menu offers either side of this one. */
const MONTHS = [2, 1, 0, -1, -2, -3];
/** A week or a month has no cancelled visits in it; the list has them. */
const VIEWS = MY_VISIT_VIEWS.filter((v) => v !== "cancelled");

/**
 * D-169, SCHED-05 (D-91): Visits as a week or a month: the person's own visits and facility sessions, with the
 * company's events and holidays and their days off. The same search bar as the list, by status, service and person; a
 * facility session is nobody's visit, so a filter leaves it out. Week: seven columns, Monday to Sunday, from 56rem of
 * page; under that a card a day, opening at today. The events and days off are under the week, and beside the month
 * from 64rem.
 */
export async function CalendarScreen({ look, asked }: { look: "week" | "month"; asked: CalendarAsked }) {
  const [now, words] = await Promise.all([readerNow(), getWords()]);
  const { lang, t, terms, f } = words;
  const w = t.schedule;
  const today = now.slice(0, 10);
  const month = monthAsked(asked.month);
  const on = dayParam(asked.on) ?? (month && month !== today.slice(0, 7) ? `${month}-01` : today);
  const [from, to] = look === "week" ? [mondayOf(on), addDays(mondayOf(on), 6)] : [monthStart(on), monthEnd(on)];
  const view = VIEWS.find((v) => v === asked.view) ?? "all";
  const service = CLIENT_SERVICES.find((s) => s === asked.service);
  const client = uuidParam(asked.client);
  const [all, attention, person] = await Promise.all([
    getDays(from, to),
    read<ServiceLogAttention>("/me/service-logs/attention"),
    client ? read<MyVisits>(`/me/visits?${new URLSearchParams({ client, size: "10" })}`).then((x) => x.client) : null,
  ]);
  const needs = (b: Booked) => b.kind === "visit" && viewOf(b.visit, now) === "todo";
  const narrowed = view !== "all" || !!service || !!client;
  const shows = (b: Booked) => (b.kind === "session" ? !narrowed : (!client || b.visit.client.id === client) && (!service || b.visit.service.kind === service) && (view === "all" || viewOf(b.visit, now) === view));
  const days: Days = { ...all, booked: new Map([...all.booked].map(([d, items]): [string, Booked[]] => [d, items.filter(shows)]).filter(([, items]) => items.length > 0)) };
  const shown = [...days.booked.values()].flat();
  const owed = shown.filter(needs).length;
  const visits = shown.filter((b) => b.kind === "visit").length;

  const here = today >= from && today <= to;
  const range = w.range(f.label(f.monthDay(from)), f.monthDay(to));
  const monthName = f.label(f.month(from.slice(0, 7)));
  const thisMonth = today.slice(0, 7);
  const toMonth = (m: string) => ({ month: m === thisMonth ? "" : m, on: "" });
  const toWeek = (d: string) => ({ on: d === mondayOf(today) ? "" : d, month: "" });
  const period: BarPeriod =
    look === "week"
      ? { label: w.dates, value: range, before: toWeek(addDays(from, -7)), after: toWeek(addDays(from, 7)), choices: [{ label: w.thisWeek, changes: toWeek(mondayOf(today)), on: here }], ...(here ? {} : { reset: toWeek(mondayOf(today)) }) }
      : {
          label: listPageWords(lang).bar.month,
          value: monthName,
          before: toMonth(monthStep(on, -1).slice(0, 7)),
          after: toMonth(monthStep(on, 1).slice(0, 7)),
          choices: MONTHS.map((n) => monthStep(today, n).slice(0, 7)).map((m) => ({ label: m === thisMonth ? w.thisMonth : f.label(f.month(m)), changes: toMonth(m), on: m === from.slice(0, 7) })),
          ...(here ? {} : { reset: toMonth(thisMonth) }),
        };
  const filters: IndexFilter[] = [
    { key: "service", label: usageWords(lang).service, icon: "kind", options: [{ value: "", label: usageWords(lang).allServices }, ...CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))] },
    { key: "view", label: t.serviceLogs.views, icon: "status", start: "all", options: VIEWS.map((v) => ({ value: v, label: terms.visitPageView[v] })) },
  ];
  const kept = { view: view === "all" ? undefined : view, service, client };
  // SCHED-06: after booking or cancelling, how many visits that was.
  const count = (raw: string | undefined) => (raw && /^\d{1,3}$/.test(raw) ? Number(raw) : 0);
  const booked = count(asked.booked);
  const cancelled = count(asked.cancelled);
  const lede = look === "month" ? w.inMonth(visits, f.month(from.slice(0, 7)).split(" ")[0]!) : here ? w.inWeek(visits) : w.inRange(visits, range);
  const views = { from, to, today, days, words, weekOf: (d: string) => lookHref("week", { day: d, today, ...kept }) };

  return (
    <>
      <AppBar title={w.title} sync />
      <main className={`${PAGE} @container flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede actions={<AddVisitLink start={{ on: on > today ? on : undefined }} />}>{[lede, owed ? w.due(owed) : null].filter(Boolean).join(", ")}</PageLede>
        {(booked > 0 || cancelled > 0) && <ArrivalToast params={["booked", "cancelled"]} title={booked > 0 ? w.booked(booked) : w.cancelled(cancelled)} />}
        <IndexFilters filters={filters} period={period} person={{ chosen: person && clientName(person), find: findPeopleForBar }}>
          <LookButtons current={look} day={here ? today : from} today={today} {...kept} />
        </IndexFilters>
        <div className={`flex flex-col gap-page ${look === "month" ? "@5xl:grid @5xl:grid-cols-[minmax(0,1fr)_16rem] @5xl:items-start" : ""}`}>
          <div className="flex min-w-0 flex-col gap-3">
            {look === "week" ? <Week {...views} /> : <Month {...views} period={monthName} needs={needs} />}
            {look === "month" && <p className="text-sm text-secondary @3xl:hidden">{w.amber}</p>}
          </div>
          <div className={`grid grid-cols-1 gap-page @2xl:grid-cols-2 ${look === "month" ? "@5xl:grid-cols-1" : ""}`}>
            <Events days={days} words={words} />
            <DaysOff off={days.off} words={words} />
          </div>
        </div>
        <LogNotices attention={attention} />
      </main>
    </>
  );
}
