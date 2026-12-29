import { PageAlerts } from "@tendline/ui/alerts";
import Link from "next/link";
import type { MyTime } from "@tendline/contracts";
import { Plus } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { TimeViews } from "@/app/time/views";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, ListTiles } from "@/components/list-parts";
import { addDays } from "@/lib/days";
import { listHref } from "@/lib/index-list";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { signedIn } from "@/lib/session";
import { entryFormHref, HOUR_SHOWS, HOUR_START, hourRows } from "@/lib/time";
import { hourColumns, HoursList, workName } from "./hours-list";

/**
 * TIME-01 to TIME-03 (D-101, D-159): Hours, the first view of Time and mileage. A week of visits and other work in one
 * table: the week and what it shows are in the search bar, and the tiles are the week's totals. An entry of other work
 * opens beside it in the side panel, and logging time is a modal (D-152). What was sent back is in the pill.
 * `q`: the address; `week` is one day of the week asked for.
 */
export async function TimeScreen({ q }: { q: { week?: string | undefined; show?: string | undefined; sort?: string | undefined; size?: string | undefined } }) {
  const words = await getWords();
  const { lang, t, f } = words;
  const w = t.travel;
  const [mine, { milesPaid }] = await Promise.all([read<MyTime>(q.week ? `/me/time?week=${q.week}` : "/me/time"), signedIn()]);
  const wk = mine.week;
  const isNow = wk.monday === wk.current;
  // The week in the address only when it is not this week.
  const weekParam = isNow ? null : wk.monday;
  const hours = (m: number) => w.hours(f.number(m / 60, 1));
  const total = wk.visitMinutes + wk.otherMinutes;
  const line = [isNow ? w.weekLine(hours(total)) : w.weekLineThen(hours(total)), mine.sentBack.length && w.sentBackN(mine.sentBack.length)].filter(Boolean).join(" · ");
  const range = w.range(f.monthDay(wk.monday), f.monthDay(addDays(wk.monday, 6)));
  const who = mine.supervisor?.name ?? null;
  const fix = mine.sentBack[0];
  const show = HOUR_SHOWS.find((x) => x === q.show) ?? "all";
  const to = (monday: string) => ({ week: monday === wk.current ? "" : monday });
  const lastWeek = addDays(wk.current, -7);
  const href = (s: string) => listHref("/time", { week: weekParam ?? undefined, sort: q.sort, size: q.size }, { show: s === "all" ? undefined : s });

  return (
    <ListSearch>
      <AppBar title={milesPaid ? w.tabs : w.noMiles.tabs} sync />
      <main className={`${PAGE} flex flex-1 flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede
          actions={
            mine.kinds.length > 0 && (
              <Link href={entryFormHref(null)} className="btn btn-primary">
                <Plus aria-hidden />
                {w.logTitle}
              </Link>
            )
          }
        >
          {line}
        </PageLede>
        <IndexList
          toolbar={
            <IndexFilters
              period={{
                label: w.weekNav,
                value: range,
                ...(wk.monday > wk.first ? { before: to(addDays(wk.monday, -7)) } : {}),
                ...(isNow ? {} : { after: to(addDays(wk.monday, 7)), reset: { week: "" } }),
                choices: [{ label: w.thisWeek, changes: { week: "" }, on: isNow }, ...(lastWeek >= wk.first ? [{ label: w.lastWeek, changes: to(lastWeek), on: wk.monday === lastWeek }] : [])],
              }}
              filters={[{ key: "show", label: w.show, icon: "show", start: "all", options: HOUR_SHOWS.map((x) => ({ value: x, label: w.shows[x] })) }]}
              sorts={{ columns: Object.values(hourColumns(t)), start: HOUR_START }}
            >
              <TimeViews now="time" t={t} milesPaid={milesPaid} sentBack={mine.sentBack.length} />
            </IndexFilters>
          }
          numbers={
            <ListTiles
              label={range}
              tiles={[
                { key: "all", label: w.shows.all, value: hours(total), sub: isNow ? w.showsText.all : w.showsText.then, tone: "main", href: href("all"), on: show === "all" },
                { key: "visits", label: w.shows.visits, short: w.showsShort.visits, value: hours(wk.visitMinutes), sub: w.showsText.visits, empty: !wk.visitMinutes, tone: "approved", href: href("visits"), on: show === "visits" },
                { key: "other", label: w.shows.other, short: w.showsShort.other, value: hours(wk.otherMinutes), sub: w.showsText.other, empty: !wk.otherMinutes, tone: "step", href: href("other"), on: show === "other" },
              ]}
            />
          }
        >
          <HoursList rows={hourRows(wk.visits, wk.entries, show, q.sort, (r) => workName(r, lang))} any={wk.visits.length + wk.entries.length > 0} weekParam={weekParam} words={words} />
        </IndexList>
        {fix && (
          <PageAlerts
            name="time"
            groups={[
              {
                key: "back",
                title: w.sentBackBar(who, mine.sentBack.length),
                tone: "warning",
                ids: mine.sentBack.map((e) => e.id),
                over: true,
                items: mine.sentBack.map((e) => ({
                  id: e.id,
                  title: f.shortDay(e.day),
                  text: e.decided?.note ?? f.clockRange(e.start, e.end),
                  act: { label: w.fixIt, href: entryFormHref(e.id, e.day) },
                })),
              },
            ]}
          />
        )}
      </main>
    </ListSearch>
  );
}
