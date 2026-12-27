import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows, SUPERVISION_KINDS, type MySupervisionEntry, type MySupervisionMonth, type MySupervisionState } from "@tendline/contracts";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ChevronRight, ClipboardCheck } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, ListRows, SortHead } from "@/components/list-parts";
import { NoneFound } from "@/components/none-found";
import { StateLabel, type Tone } from "@/components/state-label";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { getMySupervision } from "./data";

export async function generateMetadata() {
  return { title: (await getWords()).t.supervision.title };
}

// Short in a month that has ended blocks nothing now but was missed; behind is the one to act on.
const TONE: Record<MySupervisionState, Tone> = { met: "ok", on_track: "muted", behind: "warning", short: "error", no_hours: "muted" };

const SORTS = ["day", "how", "led", "time"] as const; // slop-ok: the columns of this one table
/** The newest first. */
const START = "-day";

/**
 * SUP-03 (D-85): a consultant's own supervision, opened from My job in the sidebar. The month's
 * numbers against the agency's target, the supervision they were in, then the
 * other months. Who else was in a group is left out; the client observed and
 * the notes show only for a client the person sees (the API's row-level
 * security). D-159: the month and the kind are in the search bar, over the numbers and the log. It fills the page at every width (D-151): one column on a phone,
 * and from 56rem the numbers share one row and the other months sit beside the log.
 * Not kept for use with no signal: it can name a client.
 */
export default async function MySupervisionPage({ searchParams }: { searchParams: Promise<{ month?: string; kind?: string; sort?: string }> }) {
  const raw = await searchParams;
  const [s, { t, terms, f }] = await Promise.all([getMySupervision(raw.month), getWords()]);
  const w = t.supervision;
  const current = s.today.slice(0, 7);
  const shown = s.months.find((m) => m.month === s.month) ?? s.months[0]!;
  const others = s.months.filter((m) => m.month !== shown.month);
  const monthName = (m: string) => f.label(f.month(m));
  const percent = `${f.number(s.target.percent, 1)}%`;
  const how = (e: MySupervisionEntry) => [terms.supervisionKind[e.kind], terms.supervisionMode[e.mode]].join(" · ");
  const columns = {
    day: { key: "day", label: w.day, holds: "date" },
    how: { key: "how", label: w.how, holds: "text" },
    led: { key: "led", label: w.ledByHead, holds: "text" },
    time: { key: "time", label: w.time, holds: "number" },
  } satisfies Record<(typeof SORTS)[number], SortColumn>;
  const kind = SUPERVISION_KINDS.find((k) => k === raw.kind);
  const rows = sortRows(kind ? s.entries.filter((e) => e.kind === kind) : s.entries, listSort(raw.sort, SORTS, START), { day: (e) => e.day, how, led: (e) => e.supervisor.name, time: (e) => e.minutes });
  const to = (m: MySupervisionMonth) => ({ month: m.month === current ? "" : m.month });
  // Newest first, so the month before is the next one.
  const at = s.months.indexOf(shown);
  const [before, after] = [s.months[at + 1], s.months[at - 1]];
  const line = (m: MySupervisionMonth) => (m.state === "no_hours" ? w.monthNoHours(m.minutes) : w.monthLine(m.minutes, m.targetMinutes, m.meetings, s.target.meetings));

  return (
    <ListSearch>
      <AppBar title={w.title} />
      <main className={`${PAGE} @container flex flex-col gap-page pb-28 lg:pb-12`}>
        {!s.needed ? (
          <Card>
            <CardBody>
              <EmptyState icon={<ClipboardCheck aria-hidden />} title={w.notNeeded} description={w.notNeededText(terms.staffRole.consultant)} />
            </CardBody>
          </Card>
        ) : (
          <>
            <PageLede>
              {w.lede(f.number(s.target.percent, 1), s.target.meetings)} {s.supervisor ? w.supervisor(s.supervisor.name) : w.noSupervisor}
            </PageLede>
            <IndexFilters
              period={{
                label: w.month,
                value: monthName(shown.month),
                ...(before ? { before: to(before) } : {}),
                ...(after ? { after: to(after) } : {}),
                choices: s.months.map((m) => ({ label: m.month === current ? w.thisMonth(monthName(m.month)) : monthName(m.month), changes: to(m), on: m === shown })),
                ...(shown.month === current ? {} : { reset: { month: "" } }),
              }}
              filters={[{ key: "kind", label: w.how, icon: "kind", options: [{ value: "", label: w.allKinds }, ...SUPERVISION_KINDS.map((k) => ({ value: k, label: terms.supervisionKind[k] }))] }]}
              sorts={{ columns: Object.values(columns), start: START }}
              find="findFilter"
            />

            <section aria-labelledby="sup-month" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Heading level={2} size={5} id="sup-month">{w.numbers(f.month(shown.month))}</Heading>
                <StateLabel text={terms.mySupervisionState[shown.state]} tone={TONE[shown.state]} />
              </div>
              <StatStrip label={w.numbers(f.month(shown.month))}>
                <Stat>
                  <StatTitle>{w.delivered}</StatTitle>
                  <StatValue className="tabular-nums">{w.hours(f.number(shown.hours, 1))}</StatValue>
                  <StatDesc>{w.deliveredText}</StatDesc>
                </Stat>
                <Stat>
                  <StatTitle>{w.supervised}</StatTitle>
                  <StatValue className="tabular-nums">{w.minutes(shown.minutes)}</StatValue>
                  <StatDesc>{shown.state === "no_hours" ? w.nothingNeeded : w.target(w.minutes(shown.targetMinutes))}</StatDesc>
                </Stat>
                <Stat>
                  <StatTitle>{w.share}</StatTitle>
                  <StatValue className="tabular-nums">{shown.share === null ? w.nothing : `${f.number(shown.share, 1)}%`}</StatValue>
                  <StatDesc>{w.target(percent)}</StatDesc>
                </Stat>
                <Stat>
                  <StatTitle>{w.meetings}</StatTitle>
                  <StatValue className="tabular-nums">{shown.meetings}</StatValue>
                  <StatDesc>{w.target(String(s.target.meetings))}</StatDesc>
                </Stat>
              </StatStrip>
            </section>

            <div className="flex flex-col gap-page @[56rem]:grid @[56rem]:grid-cols-[minmax(0,1fr)_24rem] @[56rem]:items-start">
              <section aria-labelledby="sup-log" className="flex flex-col gap-3">
                <Heading level={2} size={5} id="sup-log">{`${w.logged} (${s.entries.length})`}</Heading>
                <IndexList>
                  <ListRows
                    rows={rows.map((e) => ({ id: e.id, text: [f.shortDay(e.day), how(e), e.supervisor.name, e.client && clientName(e.client)].filter(Boolean).join(" ") }))}
                    empty={s.entries.length ? <NoneFound title={t.index.noMatch} text={t.index.noMatchText} /> : <NoneFound icon={<ClipboardCheck aria-hidden />} title={w.none(f.month(shown.month))} text={w.noneText} />}
                  >
                    <Card>
                    <Table size="sm" stack="xl" aria-labelledby="sup-log">
                      <thead>
                        <tr>
                          <SortHead column={columns.day} start={START} />
                          <SortHead column={columns.how} start={START} />
                          <SortHead column={columns.led} start={START} />
                          <th scope="col">{w.notes}</th>
                          <SortHead column={columns.time} start={START} />
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((e) => (
                          <RowShown key={e.id} id={e.id}>
                          <tr>
                            <th scope="row" className="font-semibold whitespace-nowrap @max-xl:flex-1 @max-xl:basis-0">{f.label(f.shortDay(e.day))}</th>
                            <td data-label={w.how} className="whitespace-nowrap @max-xl:order-2 @max-xl:basis-full">{how(e)}</td>
                            <td data-label={w.ledByHead} className="whitespace-nowrap @max-xl:order-2 @max-xl:basis-full">{e.supervisor.name}</td>
                            <td className={`w-full @max-xl:order-2 @max-xl:basis-full ${e.client || e.notes ? "" : "@max-xl:hidden"}`}>
                              <span className="flex flex-col gap-0.5">
                                {e.client && <span>{w.observed(clientName(e.client))}</span>}
                                {e.notes && <span className="whitespace-pre-line">{e.notes}</span>}
                                {!e.client && !e.notes && <span className="text-secondary">{w.nothing}</span>}
                              </span>
                            </td>
                            <td className="@max-xl:order-1 whitespace-nowrap tabular-nums">{w.minutes(e.minutes)}</td>
                          </tr>
                          </RowShown>
                        ))}
                      </tbody>
                    </Table>
                    </Card>
                  </ListRows>
                </IndexList>
              </section>

              <section aria-labelledby="sup-months" className="flex flex-col gap-3">
                <Heading level={2} size={5} id="sup-months">{w.otherMonths}</Heading>
                <Card className="overflow-hidden">
                  <CardBody className="p-0">
                    <List aria-labelledby="sup-months">
                      {others.map((m) => (
                        <ListRow key={m.month} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <Link href={m.month === current ? "/supervision" : `/supervision?month=${m.month}`} className="row-link font-semibold text-base-content no-underline">
                              {m.month === current ? w.thisMonth(monthName(m.month)) : monthName(m.month)}
                            </Link>
                            <span className="text-sm text-secondary">{line(m)}</span>
                          </span>
                          <StateLabel text={terms.mySupervisionState[m.state]} tone={TONE[m.state]} />
                          <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                        </ListRow>
                      ))}
                    </List>
                  </CardBody>
                </Card>
              </section>
            </div>
          </>
        )}
      </main>
    </ListSearch>
  );
}
