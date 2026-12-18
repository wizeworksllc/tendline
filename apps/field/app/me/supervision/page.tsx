import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Stat, StatDesc, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import type { MySupervisionMonth, MySupervisionState } from "@tendline/contracts";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ChevronRight, ClipboardCheck } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getMySupervision } from "./data";

export async function generateMetadata() {
  return { title: (await getWords()).t.supervision.title };
}

// Short in a month that has ended blocks nothing now but was missed; behind is the one to act on.
const TONE: Record<MySupervisionState, Tone> = { met: "ok", on_track: "muted", behind: "warning", short: "error", no_hours: "muted" };

/**
 * SUP-03 (D-85): a consultant's own supervision, opened from Me. The month's
 * numbers against the agency's target, the supervision they were in, then the
 * other months. Who else was in a group is left out; the client observed and
 * the notes show only for a client the person sees (the API's row-level
 * security). Phone and tablet: one column, the numbers two by two. From
 * 1024 px the page widens; once it has 56rem (a laptop with the sidebar open)
 * the numbers share one row and the other months sit beside the log.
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
      <AppBar start={<BackLink href="/me" label={t.training.backToMe} />} title={w.title} />
      <main className={`${PAGE} @container flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:max-w-5xl lg:pb-12`}>
        {!s.needed ? (
          <Card>
            <CardBody>
              <EmptyState icon={<ClipboardCheck aria-hidden />} title={w.notNeeded} description={w.notNeededText(terms.staffRole.consultant)} />
            </CardBody>
          </Card>
        ) : (
          <>
            <p className="max-w-prose text-sm text-secondary md:text-base">
              {w.lede(f.number(s.target.percent, 1), s.target.meetings)} {s.supervisor ? w.supervisor(s.supervisor.name) : w.noSupervisor}
            </p>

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

            <div className="flex flex-col gap-4 md:gap-5 @[56rem]:grid @[56rem]:grid-cols-[minmax(0,1fr)_24rem] @[56rem]:items-start">
              <section aria-labelledby="sup-log" className="flex flex-col gap-3">
                <Heading level={2} size={5} id="sup-log">{`${w.logged} (${s.entries.length})`}</Heading>
                <Card className="overflow-hidden">
                  {s.entries.length ? (
                    <List aria-labelledby="sup-log">
                      {s.entries.map((e) => (
                        <ListRow key={e.id} className="flex-col items-start gap-1 px-4 py-3 md:px-5">
                          <span className="flex w-full flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold">{f.label(f.shortDay(e.day))}</span>
                            <span className="tabular-nums">{w.minutes(e.minutes)}</span>
                          </span>
                          <span className="text-sm text-secondary">{[terms.supervisionKind[e.kind], terms.supervisionMode[e.mode], w.ledBy(e.supervisor.name)].join(" · ")}</span>
                          {e.client && <span className="text-sm">{w.observed(`${e.client.firstName} ${e.client.lastName}`)}</span>}
                          {e.notes && <span className="text-sm whitespace-pre-line">{e.notes}</span>}
                        </ListRow>
                      ))}
                    </List>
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
                            <Link href={m.month === current ? "/me/supervision" : `/me/supervision?month=${m.month}`} className="row-link font-semibold text-base-content no-underline">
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
