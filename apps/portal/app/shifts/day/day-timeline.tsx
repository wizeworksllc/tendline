import Link from "next/link";
import { Card } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import type { PortalShift } from "@tendline/contracts";
import { LOCALES, type Lang, type PortalWords } from "@tendline/i18n";
import { clock } from "@/lib/format";
import { readerZone } from "@/lib/zone";
import { shiftHref } from "../shift-row";
import { shiftName, shiftWhen } from "../shift-text";
import type { Place } from "../place";

const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** The hours shown: one before the first start to one after the last end, never under 8, within the day. */
function hoursOf(spans: { start: number; end: number }[]) {
  let first = Math.max(0, Math.floor(Math.min(...spans.map((s) => s.start)) / 60) - 1);
  let last = Math.min(24, Math.ceil(Math.max(...spans.map((s) => s.end)) / 60) + 1);
  while (last - first < 8) {
    if (last < 24) last++;
    else first--;
  }
  return { first, last };
}

/**
 * PORTAL-04: one day of the roster as a timeline, as the staff Visits day: one row per person, each shift a block as
 * long as it runs, so the hours nobody covers show as space. A shift past midnight runs to the right edge. On today a
 * red line marks the time now, and the line under the timeline says so in words. Shown from 56rem of page; the list
 * under it stays at every width.
 */
export async function DayTimeline({ shifts, day, today, place, lang, t }: { shifts: PortalShift[]; day: string; today: string; place: Place; lang: Lang; t: PortalWords }) {
  const start = (s: PortalShift) => minutesOf(s.start.time);
  const end = (s: PortalShift) => (s.end.day === day ? minutesOf(s.end.time) : 24 * 60);
  const { first, last } = hoursOf(shifts.map((s) => ({ start: start(s), end: end(s) })));
  const span = (last - first) * 60;
  const at = (m: number) => `${(((m - first * 60) / span) * 100).toFixed(3)}%`;
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const hourLabel = (h: number) => new Date(Date.UTC(2000, 0, 1, h)).toLocaleTimeString(LOCALES[lang], { hour: "numeric", timeZone: "UTC" });
  const people = [...new Map(shifts.map((s) => [s.personId, s.name])).entries()].sort((a, b) => a[1].localeCompare(b[1], LOCALES[lang]));

  let now: number | null = null;
  if (day === today) {
    const zone = await readerZone();
    const m = minutesOf(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...(zone ? { timeZone: zone } : {}) }));
    if (m >= first * 60 && m <= last * 60) now = m;
  }

  return (
    <div className="hidden flex-col gap-2 @4xl:flex">
      <Card className="overflow-x-auto">
        <div role="group" aria-label={t.dayTimeline}>
          <div className="grid grid-cols-[10rem_minmax(0,1fr)] border-b border-base-300">
            <span />
            <div className="grid text-sm text-secondary" style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }}>
              {hours.map((h, i) => (
                <span key={h} className="border-l border-base-300 py-2 ps-1.5">
                  {/* Past 12 hours every other hour is named, so the names never run into each other. */}
                  {hours.length <= 12 || i % 2 === 0 ? hourLabel(h) : ""}
                </span>
              ))}
            </div>
          </div>
          {people.map(([id, name]) => (
            <div key={id} className="grid grid-cols-[10rem_minmax(0,1fr)] border-b border-base-300 last:border-b-0">
              <span className="truncate px-3 py-3.5 text-sm font-semibold">{name}</span>
              <div className="relative h-13">
                {shifts
                  .filter((s) => s.personId === id)
                  .map((s) => {
                    const when = shiftWhen(s, lang, t);
                    return (
                      <Link
                        key={s.id}
                        href={shiftHref(s, place)}
                        aria-label={shiftName(s, lang, t)}
                        title={`${when.from} – ${when.to} · ${s.name}`}
                        className={clickableCardClasses({ className: "absolute top-1 h-11 justify-center gap-0 overflow-hidden px-2 py-0.5 leading-tight no-underline" })}
                        style={{ left: at(start(s)), width: `calc(${at(end(s))} - ${at(start(s))} - 4px)` }}
                      >
                        <span className="truncate text-sm tabular-nums">
                          {when.from} – {when.to}
                        </span>
                      </Link>
                    );
                  })}
                {now !== null && <span aria-hidden className="absolute inset-y-0 w-0.5 bg-error" style={{ left: at(now) }} />}
              </div>
            </div>
          ))}
        </div>
      </Card>
      {now !== null && <p className="text-sm text-secondary">{t.timelineNow(clock(`${String(Math.floor(now / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}`, lang))}</p>}
    </div>
  );
}
