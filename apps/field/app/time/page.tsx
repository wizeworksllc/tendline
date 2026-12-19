import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Stat, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import type { MyDay, TimeEntryStatus } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { Clock } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { AppBar, PAGE } from "@/components/app-bar";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { getMyTime } from "./data";
import { TimeTabs } from "./tabs";
import { TimeForm } from "./time-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.travel.tabs };
}

// Waiting is quiet: nothing for the person to do yet.
const TONE: Record<TimeEntryStatus, Tone> = { submitted: "muted", approved: "ok", sent_back: "warning" };

/**
 * TIME-01 to TIME-03 (D-70, D-91): this week's hours, then work outside
 * visits. The form first, then the last two months; an entry not approved yet
 * opens to fix it, the reason it was sent back beside it. From 56rem of page
 * the form sits beside the list. Mileage and expenses are the other tab.
 */
export default async function MyTimePage() {
  const [mine, day, { lang, t, terms, f }] = await Promise.all([getMyTime(), read<MyDay>("/me/day"), getWords()]);
  const w = hoursWords(lang).time;
  // Hours with one decimal, as on Today: three numbers share a phone's width.
  const hours = (minutes: number) => t.travel.hours(f.number(minutes / 60, 1));

  return (
    <>
      <AppBar title={t.travel.tabs} />
      <main className={`${PAGE} @container flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <TimeTabs current="time" t={t} />
        <section aria-labelledby="this-week" className="flex flex-col gap-3">
          <Heading level={2} size={5} id="this-week">{t.travel.thisWeek}</Heading>
          <StatStrip label={t.travel.thisWeek}>
            <Stat>
              <StatTitle>{t.travel.visitTime}</StatTitle>
              <StatValue className="tabular-nums">{hours(day.week.minutes)}</StatValue>
            </Stat>
            <Stat>
              <StatTitle>{t.travel.otherTime}</StatTitle>
              <StatValue className="tabular-nums">{hours(mine.weekMinutes)}</StatValue>
            </Stat>
            <Stat>
              <StatTitle>{t.travel.total}</StatTitle>
              <StatValue className="tabular-nums">{hours(day.week.minutes + mine.weekMinutes)}</StatValue>
            </Stat>
          </StatStrip>
        </section>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
        <div className="flex flex-col gap-4 md:gap-5 @4xl:grid @4xl:grid-cols-[24rem_minmax(0,1fr)] @4xl:items-start">
        {mine.kinds.length > 0 && (
          <section aria-labelledby="log-time" className="flex flex-col gap-3">
            <Heading level={2} size={5} id="log-time">{w.log}</Heading>
            <Card>
              <CardBody>
                <TimeForm kinds={mine.kinds} clients={mine.clients} today={mine.today} />
              </CardBody>
            </Card>
          </section>
        )}
        <section aria-labelledby="my-time" className="flex flex-col gap-3">
          <Heading level={2} size={5} id="my-time">{w.mine}</Heading>
          <Card className="overflow-hidden">
            {mine.items.length ? (
              <List aria-labelledby="my-time">
                {mine.items.map((e) => {
                  const open = e.status !== "approved";
                  const title = `${timeKindName(e.kind, lang)}, ${f.shortDay(e.day)}`;
                  return (
                    <ListRow key={e.id} className={`flex-col items-start gap-1 px-4 py-3 md:px-5 ${open ? "row-link-host" : ""}`}>
                      <span className="flex w-full flex-wrap items-center justify-between gap-2">
                        {open ? (
                          <Link href={`/time/${e.id}`} className="row-link font-semibold text-base-content no-underline">{title}</Link>
                        ) : (
                          <span className="font-semibold">{title}</span>
                        )}
                        <StateLabel text={e.paid ? w.paid : terms.timeEntryStatus[e.status]} tone={e.paid ? "muted" : TONE[e.status]} />
                      </span>
                      <span className="text-sm text-secondary">{[w.whenHow(f.clockRange(e.start, e.end), f.duration(e.minutes)), e.client?.name].filter(Boolean).join(" · ")}</span>
                      {e.status === "sent_back" && e.decided?.note && <span className="text-sm">{e.decided.note}</span>}
                    </ListRow>
                  );
                })}
              </List>
            ) : (
              <CardBody>
                <EmptyState icon={<Clock aria-hidden />} title={w.noneMine} description={w.noneMineText} />
              </CardBody>
            )}
          </Card>
        </section>
        </div>
      </main>
    </>
  );
}
