import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { TimeEntryStatus } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { Clock } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getMyTime } from "./data";
import { TimeForm } from "./time-form";

export async function generateMetadata() {
  const { lang } = await getWords();
  return { title: hoursWords(lang).time.mine };
}

// Waiting is quiet: nothing for the person to do yet.
const TONE: Record<TimeEntryStatus, Tone> = { submitted: "muted", approved: "ok", sent_back: "warning" };

/**
 * TIME-01 to TIME-03 (D-70): work outside visits, logged from the phone. The
 * form first, then the last two months; an entry not approved yet opens to
 * fix it, the reason it was sent back beside it.
 */
export default async function MyTimePage() {
  const [mine, { lang, t, terms, f }] = await Promise.all([getMyTime(), getWords()]);
  const w = hoursWords(lang).time;
  return (
    <>
      <AppBar start={<BackLink href="/me" label={t.training.backToMe} />} title={w.mine} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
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
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Heading level={2} size={5} id="my-time">{w.mine}</Heading>
            <span className="text-sm text-secondary">{w.weekTotal(f.duration(mine.weekMinutes))}</span>
          </div>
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
      </main>
    </>
  );
}
