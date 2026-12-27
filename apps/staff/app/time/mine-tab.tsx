import { Stat, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import type { MyTime, TimeEntry } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { StatStrip } from "@tendline/ui/stat-strip";
import { IndexFilters } from "@/components/list-parts";
import { ListAndPanel, SidePanel } from "@/components/list-and-panel";
import { PickOne } from "./approve-tab";
import { EditTimeDialog, RemoveTimeDialog } from "./dialogs";
import { tabFilter, weekPeriod } from "./filters";
import { EntryDetails, hourNumber, plusDays, Stepper, WeekDays, type Words } from "./parts";

/**
 * TIME-01 (D-101, D-103): the reader's own hours, as the consultant app shows
 * them: a week by day, and an entry of other work beside the list, to change
 * or remove until it is approved. `waiting`: how many entries wait for the reader, who then has the page's other lists
 * too, in the bar; null for someone who only has their own time.
 */
export function MineTab({ mine, open, waiting, words }: { mine: MyTime; open?: string; waiting: number | null; words: Words }) {
  const { lang, f } = words;
  const o = hoursWords(lang).office;
  const wk = mine.week;
  const weekParam = wk.monday === wk.current ? undefined : wk.monday;
  const href = (q: { week?: string; open?: string }) => {
    const s = new URLSearchParams(Object.entries({ ...(waiting !== null ? { tab: "mine" } : {}), ...q }).filter(([, v]) => v) as [string, string][]).toString();
    return `/time${s ? `?${s}` : ""}`;
  };
  const known = (id?: string): TimeEntry | undefined => (id ? [...wk.entries, ...mine.sentBack].find((e) => e.id === id) : undefined);
  const opened = known(open);
  const range = o.range(f.monthDay(wk.monday), f.monthDay(plusDays(wk.monday, 6)));
  const hours = (m: number) => o.hours(hourNumber(m, lang));
  const editable = opened && opened.status !== "approved" && !opened.paid;
  const empty = !wk.visits.length && !wk.entries.length;

  return (
    <div className="flex flex-col gap-page">
    {waiting !== null && (
      <div className={opened ? "max-xl:hidden" : undefined}>
        <IndexFilters period={weekPeriod(wk, words)} filters={[tabFilter(waiting, lang)]} />
      </div>
    )}
    <WeekFrame
      alone={empty}
      chosen={!!opened}
      labelledBy="entry-title"
      list={
        <>
          {waiting === null && <Stepper
            label={o.weekNav}
            title={wk.monday === wk.current ? o.thisWeekRange(range) : range}
            before={wk.monday > wk.first ? href({ week: plusDays(wk.monday, -7) }) : null}
            after={wk.monday < wk.current ? href({ week: plusDays(wk.monday, 7) === wk.current ? undefined : plusDays(wk.monday, 7) }) : null}
            beforeLabel={o.weekBefore}
            afterLabel={o.weekAfter}
          />}
          <StatStrip label={range}>
            <Stat>
              <StatTitle>{o.visitTime}</StatTitle>
              <StatValue className="tabular-nums">{hours(wk.visitMinutes)}</StatValue>
            </Stat>
            <Stat>
              <StatTitle>{o.otherTime}</StatTitle>
              <StatValue className="tabular-nums">{hours(wk.otherMinutes)}</StatValue>
            </Stat>
            <Stat>
              <StatTitle>{o.total}</StatTitle>
              <StatValue className="tabular-nums">{hours(wk.visitMinutes + wk.otherMinutes)}</StatValue>
            </Stat>
          </StatStrip>
          <WeekDays week={wk} today={mine.today} shown={opened?.id ?? null} open={(id) => href({ week: weekParam, open: id })} words={words} />
        </>
      }
      panel={
        opened ? (
          <SidePanel
            key={opened.id}
            back={href({ week: weekParam })}
            backLabel={o.back}
            footer={
              editable ? (
                <>
                  <EditTimeDialog entry={opened} kinds={mine.kinds} clients={mine.clients} today={mine.today} />
                  <RemoveTimeDialog entry={opened} what={`${timeKindName(opened.kind, lang)}, ${f.shortDay(opened.day)}`} />
                </>
              ) : undefined
            }
          >
            <EntryDetails entry={opened} supervisor={mine.supervisor?.name ?? null} day={null} weekHref={null} words={words} />
          </SidePanel>
        ) : (
          <PickOne title={o.pickOne} text={o.pickMineText} />
        )
      }
    />
    </div>
  );
}

/** The week with an entry beside it, or on its own when there is nothing to open. */
function WeekFrame({ alone, list, ...rest }: { alone: boolean } & React.ComponentProps<typeof ListAndPanel>) {
  return alone ? <div className="flex flex-col gap-3">{list}</div> : <ListAndPanel list={list} {...rest} />;
}
