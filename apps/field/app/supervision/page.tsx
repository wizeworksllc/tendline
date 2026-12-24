import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import type { MySupervisionMonth, MySupervisionState } from "@tendline/contracts";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ChevronRight, ClipboardCheck } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getMySupervision } from "./data";

export async function generateMetadata() {
  return { title: (await getWords()).t.supervision.title };
}

// Short in a month that has ended blocks nothing now but was missed; behind is the one to act on.
const TONE: Record<MySupervisionState, Tone> = { met: "ok", on_track: "muted", behind: "warning", short: "error", no_hours: "muted" };

/**
 * SUP-03 (D-85): a consultant's own supervision, opened from My job in the sidebar. The month's
 * numbers against the agency's target, the supervision they were in, then the
 * other months. Who else was in a group is left out; the client observed and
 * the notes show only for a client the person sees (the API's row-level
 * security). It fills the page at every width (D-151): one column on a phone,
 * and from 56rem the numbers share one row and the other months sit beside the log.
 * Not kept for use with no signal: it can name a client.
 */
export default async function MySupervisionPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month: asked } = await searchParams;
  const [s, { t, terms, f }] = await Promise.all([getMySupervision(asked), getWords()]);
  const w = t.supervision;
  const current = s.today.slice(0, 7);
  const shown = s.months.find((m) => m.month === s.month) ?? s.months[0]!;
  const others = s.months.filter((m) => m.month !== shown.month);
  const monthName = (m: string) => f.label(f.month(m));
  const percent = `${f.number(s.target.percent, 1)}%`;
  const line = (m: MySupervisionMonth) => (m.state === "no_hours" ? w.monthNoHours(m.minutes) : w.monthLine(m.minutes, m.targetMinutes, m.meetings, s.target.meetings));

  return (
    <>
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
                <Card className="overflow-hidden">
                  {s.entries.length ? (
                    <Table size="sm" stack="xl" aria-labelledby="sup-log">
                      <thead>
                        <tr>
                          <th scope="col">{w.day}</th>
                          <th scope="col">{w.how}</th>
                          <th scope="col">{w.ledByHead}</th>
                          <th scope="col">{w.notes}</th>
                          <th scope="col" className="text-end">{w.time}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.entries.map((e) => (
                          <tr key={e.id}>
                            <th scope="row" className="font-semibold whitespace-nowrap @max-xl:flex-1 @max-xl:basis-0">{f.label(f.shortDay(e.day))}</th>
                            <td data-label={w.how} className="whitespace-nowrap @max-xl:order-2 @max-xl:basis-full">{[terms.supervisionKind[e.kind], terms.supervisionMode[e.mode]].join(" · ")}</td>
                            <td data-label={w.ledByHead} className="whitespace-nowrap @max-xl:order-2 @max-xl:basis-full">{e.supervisor.name}</td>
                            <td className={`w-full @max-xl:order-2 @max-xl:basis-full ${e.client || e.notes ? "" : "@max-xl:hidden"}`}>
                              <span className="flex flex-col gap-0.5">
                                {e.client && <span>{w.observed(`${e.client.firstName} ${e.client.lastName}`)}</span>}
                                {e.notes && <span className="whitespace-pre-line">{e.notes}</span>}
                                {!e.client && !e.notes && <span className="text-secondary">{w.nothing}</span>}
                              </span>
                            </td>
                            <td className="text-end @max-xl:order-1 whitespace-nowrap tabular-nums">{w.minutes(e.minutes)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  ) : (
                    <CardBody>
                      <EmptyState icon={<ClipboardCheck aria-hidden />} title={w.none(f.month(shown.month))} description={w.noneText} />
                    </CardBody>
                  )}
                </Card>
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
    </>
  );
}
