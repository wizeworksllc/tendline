import { Card, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows, TIME_OFF_STATUSES, type TimeOff, type TimeOffStatus } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { CalendarDays } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { zoneName } from "@tendline/ui/week-lines";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, ListRows, ListTiles, SortHead } from "@/components/list-parts";
import { NoneFound } from "@/components/none-found";
import { StateLabel, type Tone } from "@/components/state-label";
import { listHref } from "@/lib/index-list";
import { getWords } from "@/lib/lang";
import { AskForTimeOff } from "./ask-form";
import { getMyTimeOff } from "./data";
import { WithdrawButton } from "./withdraw-button";

export async function generateMetadata() {
  const { lang } = await getWords();
  return { title: hoursWords(lang).off.mine };
}

// Waiting is quiet: nothing for the person to do yet.
const TONE: Record<TimeOffStatus, Tone> = { requested: "muted", approved: "ok", declined: "error", withdrawn: "muted" };

const SORTS = ["days", "kind", "hours", "status"] as const; // slop-ok: the columns of this one table
/** The newest days first. */
const START = "-days";

/**
 * PTO-01, PTO-04 (D-74, D-151): what was asked and decided in the last year, as
 * a table, with Ask for time off in the header, which opens the form over the
 * page. D-159: the search bar, then the requests waiting, approved and declined as tiles. A request not decided, or approved and not paid yet, can be taken back.
 */
export default async function MyTimeOffPage({ searchParams }: { searchParams: Promise<{ status?: string; sort?: string; size?: string }> }) {
  const [raw, mine, { lang, t, terms, f }] = await Promise.all([searchParams, getMyTimeOff(), getWords()]);
  const w = hoursWords(lang).off;
  const status = TIME_OFF_STATUSES.find((x) => x === raw.status);
  const days = (r: TimeOff) => (r.firstDay === r.lastDay ? f.shortDay(r.firstDay) : w.dayRange(f.shortDay(r.firstDay), f.shortDay(r.lastDay)));
  const when = (r: TimeOff) => (r.part ? `${days(r)}, ${f.clockRange(r.part.start, r.part.end)}` : days(r));
  const count = (x: TimeOffStatus) => mine.items.filter((r) => r.status === x).length;
  const href = (x: string | undefined) => listHref("/time-off", { sort: raw.sort, size: raw.size }, { status: x });
  const columns = {
    days: { key: "days", label: w.days, holds: "date" },
    kind: { key: "kind", label: w.kind, holds: "text" },
    hours: { key: "hours", label: w.hours, holds: "number" },
    status: { key: "status", label: w.status, holds: "status" },
  } satisfies Record<(typeof SORTS)[number], SortColumn>;
  const rows = sortRows(status ? mine.items.filter((r) => r.status === status) : mine.items, listSort(raw.sort, SORTS, START), {
    days: (r) => r.firstDay,
    kind: (r) => timeOffKindName(r.kind, lang),
    hours: (r) => (r.kind.paid ? r.hours : null),
    status: (r) => TIME_OFF_STATUSES.indexOf(r.status),
  });
  const tile = (x: TimeOffStatus, tone: "short" | "approved" | "over") => ({ key: x, label: terms.timeOffStatus[x], value: count(x), tone, href: href(x), on: status === x });
  return (
    <ListSearch>
      <AppBar title={w.mine} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede actions={mine.kinds.length > 0 && <AskForTimeOff kinds={mine.kinds} today={mine.today} zone={zoneName(mine.zone, lang)} />}>{w.lede}</PageLede>
        <IndexList
          toolbar={
            <IndexFilters
              filters={[{ key: "status", label: w.status, icon: "status", options: [{ value: "", label: w.allStatuses, count: mine.items.length }, ...TIME_OFF_STATUSES.map((x) => ({ value: x, label: terms.timeOffStatus[x], count: count(x) }))] }]}
              sorts={{ columns: Object.values(columns), start: START }}
              find="findFilter"
            />
          }
          numbers={<ListTiles label={w.mine} tiles={[{ key: "all", label: w.allStatuses, value: mine.items.length, tone: "main", href: href(undefined), on: !status }, tile("requested", "short"), tile("approved", "approved"), tile("declined", "over")]} />}
        >
          <ListRows
            rows={rows.map((r) => ({ id: r.id, text: [when(r), timeOffKindName(r.kind, lang), terms.timeOffStatus[r.status]].join(" ") }))}
            empty={mine.items.length ? <NoneFound title={t.index.noMatch} text={t.index.noMatchText} /> : <NoneFound icon={<CalendarDays aria-hidden />} title={w.noneMine} text={w.noneMineText} />}
          >
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <SortHead column={columns.days} start={START} />
                    <SortHead column={columns.kind} start={START} />
                    <SortHead column={columns.hours} start={START} />
                    <SortHead column={columns.status} start={START} />
                    <th scope="col"><span className="sr-only">{w.actions}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <RowShown key={r.id} id={r.id}>
                      <tr>
                        <th scope="row" className="font-normal @max-xl:flex-1 @max-xl:basis-0">
                          <span className="flex flex-col">
                            <span className="font-semibold">{days(r)}</span>
                            {r.part && <span className="text-sm text-secondary">{f.clockRange(r.part.start, r.part.end)}</span>}
                          </span>
                        </th>
                        <td data-label={w.kind} className="@max-xl:order-2 @max-xl:basis-full">{timeOffKindName(r.kind, lang)}</td>
                        <td data-label={w.hours} className="@max-xl:order-2 whitespace-nowrap tabular-nums">{r.kind.paid ? w.hoursValue(String(r.hours)) : w.unpaid}</td>
                        <td className="@max-xl:order-1">
                          <span className="flex flex-col items-start gap-0.5 @max-xl:items-end">
                            <StateLabel text={terms.timeOffStatus[r.status]} tone={TONE[r.status]} />
                            {r.status === "declined" && r.decided?.note && <span className="text-sm">{r.decided.note}</span>}
                          </span>
                        </td>
                        <td className="text-end @max-xl:order-3">
                          {(r.status === "requested" || (r.status === "approved" && !r.paid)) && <WithdrawButton id={r.id} what={`${timeOffKindName(r.kind, lang)}, ${when(r)}`} />}
                        </td>
                      </tr>
                    </RowShown>
                  ))}
                </tbody>
              </Table>
            </Card>
          </ListRows>
        </IndexList>
      </main>
    </ListSearch>
  );
}
