import Link from "next/link";
import { Card } from "@wizeworks/silicaui-react";
import type { VisitSummary } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { LOCALES } from "@tendline/i18n";
import { visitColor } from "@tendline/ui/visit-look";
import { PersonAvatar } from "@/components/person-avatar";
import { clientLabel, listName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { blockLanes, timelineHours } from "@/lib/visits";
import { readerZone } from "@/lib/zone";

/** One lane of blocks, in rem: a 2.75rem block and its gap. */
const LANE_REM = 3.25;

const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * VISIT-01: one day as a timeline, one row per consultant, each visit a block as
 * long as it is booked for. The hours run from one before the first visit to one
 * after the last, never under 8 (timelineHours), so each block can show its time
 * and client. On today a line marks the time now. Shown from 1280 px; the table
 * below it stays, with what each check found. Below 1280 px the table is the
 * whole view, as on the week board. fullNames: CLIENT-01, as on the table.
 */
export async function DayTimeline({ visits, day, today, fullNames = false }: { visits: VisitSummary[]; day: string; today: string; fullNames?: boolean }) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.visits.timeline;
  const onDay = visits.filter((v) => v.scheduledStart.day === day);
  if (!onDay.length) return null;

  const start = (v: VisitSummary) => minutesOf(v.scheduledStart.time);
  // A visit that runs past midnight ends on the timeline's right edge.
  const end = (v: VisitSummary) => (v.scheduledEnd.day === day ? minutesOf(v.scheduledEnd.time) : 24 * 60);
  const { first, last } = timelineHours(onDay.map((v) => ({ start: start(v), end: end(v) })));
  const span = (last - first) * 60;
  const at = (m: number) => `${(((m - first * 60) / span) * 100).toFixed(3)}%`;
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const hourLabel = (h: number) =>
    new Date(Date.UTC(2000, 0, 1, h)).toLocaleTimeString(LOCALES[lang], { hour: "numeric", timeZone: "UTC" });

  const people = [...new Map(onDay.map((v) => [v.staff.id, v.staff.name])).entries()].sort((a, b) => a[1].localeCompare(b[1], LOCALES[lang]));
  let now: number | null = null;
  if (day === today) {
    const zone = await readerZone();
    const clock = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...(zone ? { timeZone: zone } : {}) });
    const m = minutesOf(clock);
    if (m >= first * 60 && m <= last * 60) now = m;
  }
  const nowText = now === null ? null : f.clock(`${String(Math.floor(now / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}`);

  return (
    <div className="hidden flex-col gap-2 xl:flex">
      <Card className="overflow-x-auto">
        <div className="min-w-[56rem]" role="group" aria-label={t.label}>
          <div className="grid grid-cols-[14rem_minmax(0,1fr)] border-b border-base-300">
            <span />
            <div className="grid text-sm text-secondary" style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }}>
              {hours.map((h) => (
                <span key={h} className="border-l border-base-300 py-2 ps-1.5">
                  {hourLabel(h)}
                </span>
              ))}
            </div>
          </div>
          {people.map(([id, person]) => {
            const mine = onDay.filter((v) => v.staff.id === id);
            // Blocks too close for their words take a second lane; the row grows by one block height a lane.
            const lanes = blockLanes(mine.map((v) => ({ id: v.id, start: start(v), end: end(v) })), { first, last });
            const count = Math.max(1, ...[...lanes.values()].map((l) => l + 1));
            return (
              <div key={id} className="grid grid-cols-[14rem_minmax(0,1fr)] border-b border-base-300 last:border-b-0">
                <Link href={`/visits?staff=${id}${day === today ? "" : `&day=${day}`}`} className="link link-hover flex min-w-0 items-center gap-2.5 px-4 font-semibold sm:px-6">
                  <PersonAvatar name={person} photoId={null} size="sm" label={false} className="flex-none" />
                  <span className="min-w-0 truncate">{person}</span>
                </Link>
                <div className="relative" style={{ height: `${count * LANE_REM}rem` }}>
                  {mine.map((v) => {
                    const stage = visitStage(v);
                    const says = terms.visitStage[stage];
                    const name = clientLabel(v.client, fullNames, true);
                    const full = fullNames ? listName(v.client) : name;
                    const time = f.clock(v.scheduledStart.time);
                    const lane = lanes.get(v.id) ?? 0;
                    return (
                      <Link
                        key={v.id}
                        href={`/visits/${v.id}`}
                        scroll={false}
                        title={`${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)} · ${full} · ${v.staff.name} · ${says}`}
                        className={`absolute flex h-11 min-w-[6.5rem] flex-col justify-center overflow-hidden rounded-field px-2 py-0.5 leading-tight no-underline hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content ${visitColor(stage)}`}
                        style={{ top: `${lane * LANE_REM + 0.25}rem`, left: at(start(v)), width: `calc(${at(end(v))} - ${at(start(v))} - 4px)` }}
                      >
                        <span className="truncate text-sm font-semibold">{name}</span>
                        <span className="truncate text-sm tabular-nums">{time}{stage === "late" ? ` · ${says}` : ""}</span>
                        <span className="sr-only">{t.blockRest(says, f.clock(v.scheduledEnd.time))}</span>
                      </Link>
                    );
                  })}
                  {now !== null && <span aria-hidden className="absolute inset-y-0 w-0.5 bg-error" style={{ left: at(now) }} />}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <p className="text-sm text-secondary">{nowText ? `${t.now(nowText)} ${t.key}` : t.key}</p>
    </div>
  );
}
