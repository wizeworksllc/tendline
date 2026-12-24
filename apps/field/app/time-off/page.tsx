import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { TIME_OFF_STATUSES, type TimeOff, type TimeOffStatus } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { CalendarDays } from "@tendline/ui/icons";
import { zoneName } from "@tendline/ui/week-lines";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters } from "@/components/index-filters";
import { IndexList } from "@/components/index-parts";
import { StateLabel, type Tone } from "@/components/state-label";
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

/**
 * PTO-01, PTO-04 (D-74, D-151): what was asked and decided in the last year, as
 * a table, with Ask for time off in the header, which opens the form over the
 * page. A request not decided, or approved and not paid yet, can be taken back.
 */
export default async function MyTimeOffPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ status: asked }, mine, { lang, terms, f }] = await Promise.all([searchParams, getMyTimeOff(), getWords()]);
  const w = hoursWords(lang).off;
  const status = TIME_OFF_STATUSES.find((x) => x === asked);
  const shown = status ? mine.items.filter((r) => r.status === status) : mine.items;
  const days = (r: TimeOff) => (r.firstDay === r.lastDay ? f.shortDay(r.firstDay) : w.dayRange(f.shortDay(r.firstDay), f.shortDay(r.lastDay)));
  const when = (r: TimeOff) => (r.part ? `${days(r)}, ${f.clockRange(r.part.start, r.part.end)}` : days(r));
  return (
    <>
      <AppBar title={w.mine} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede actions={mine.kinds.length > 0 && <AskForTimeOff kinds={mine.kinds} today={mine.today} zone={zoneName(mine.zone, lang)} />}>{w.lede}</PageLede>
        <IndexList
          toolbar={
            <IndexFilters
              path="/time-off"
              title={w.filtersTitle}
              filters={[
                {
                  key: "status",
                  label: w.status,
                  place: "row",
                  options: [{ value: "", label: w.allStatuses, count: mine.items.length }, ...TIME_OFF_STATUSES.map((x) => ({ value: x, label: terms.timeOffStatus[x], count: mine.items.filter((r) => r.status === x).length }))],
                },
              ]}
            />
          }
        >
          <Card>
            {shown.length ? (
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <th scope="col">{w.days}</th>
                    <th scope="col">{w.kind}</th>
                    <th scope="col">{w.hours}</th>
                    <th scope="col">{w.status}</th>
                    <th scope="col"><span className="sr-only">{w.actions}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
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
                  ))}
                </tbody>
              </Table>
            ) : (
              <CardBody>
                <EmptyState icon={<CalendarDays aria-hidden />} title={mine.items.length ? w.noneStatus : w.noneMine} description={mine.items.length ? w.noneStatusText : w.noneMineText} />
              </CardBody>
            )}
          </Card>
        </IndexList>
      </main>
    </>
  );
}
