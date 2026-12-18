import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { TimeOff, TimeOffStatus } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { CalendarDays } from "@tendline/ui/icons";
import { zoneName } from "@tendline/ui/week-lines";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { AskForm } from "./ask-form";
import { getMyTimeOff } from "./data";
import { WithdrawButton } from "./withdraw-button";

export async function generateMetadata() {
  const { lang } = await getWords();
  return { title: hoursWords(lang).off.mine };
}

// Waiting is quiet: nothing for the person to do yet.
const TONE: Record<TimeOffStatus, Tone> = { requested: "muted", approved: "ok", declined: "error", withdrawn: "muted" };

/**
 * PTO-01, PTO-04 (D-74): ask for time off from the phone, and see what was
 * asked and decided in the last year. A request not decided, or approved and
 * not paid yet, can be taken back.
 */
export default async function MyTimeOffPage() {
  const [mine, { lang, t, terms, f }] = await Promise.all([getMyTimeOff(), getWords()]);
  const w = hoursWords(lang).off;
  const when = (r: TimeOff) =>
    r.part ? `${f.shortDay(r.firstDay)}, ${f.clockRange(r.part.start, r.part.end)}` : r.firstDay === r.lastDay ? f.shortDay(r.firstDay) : w.dayRange(f.shortDay(r.firstDay), f.shortDay(r.lastDay));
  return (
    <>
      <AppBar start={<BackLink href="/me" label={t.training.backToMe} />} title={w.mine} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
        {mine.kinds.length > 0 && (
          <section aria-labelledby="ask" className="flex flex-col gap-3">
            <Heading level={2} size={5} id="ask">{w.ask}</Heading>
            <Card>
              <CardBody>
                <AskForm kinds={mine.kinds} today={mine.today} zone={zoneName(mine.zone, lang)} />
              </CardBody>
            </Card>
          </section>
        )}
        <section aria-labelledby="mine" className="flex flex-col gap-3">
          <Heading level={2} size={5} id="mine">{w.mine}</Heading>
          <Card className="overflow-hidden">
            {mine.items.length ? (
              <List aria-labelledby="mine">
                {mine.items.map((r) => (
                  <ListRow key={r.id} className="flex-col items-start gap-1 px-4 py-3 md:px-5">
                    <span className="flex w-full flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{when(r)}</span>
                      <StateLabel text={terms.timeOffStatus[r.status]} tone={TONE[r.status]} />
                    </span>
                    <span className="text-sm text-secondary">
                      {[timeOffKindName(r.kind, lang), r.kind.paid ? w.hoursValue(String(r.hours)) : w.unpaid].join(" · ")}
                    </span>
                    {r.status === "declined" && r.decided?.note && <span className="text-sm">{r.decided.note}</span>}
                    {(r.status === "requested" || (r.status === "approved" && !r.paid)) && (
                      <WithdrawButton id={r.id} what={`${timeOffKindName(r.kind, lang)}, ${when(r)}`} />
                    )}
                  </ListRow>
                ))}
              </List>
            ) : (
              <CardBody>
                <EmptyState icon={<CalendarDays aria-hidden />} title={w.noneMine} description={w.noneMineText} />
              </CardBody>
            )}
          </Card>
        </section>
      </main>
    </>
  );
}
