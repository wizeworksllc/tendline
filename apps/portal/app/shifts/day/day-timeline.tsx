import Link from "next/link";
import { Card } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import { LOCALES, type Lang, type PortalWords } from "@tendline/i18n";
import { ArrowRight } from "@tendline/ui/icons";
import { clock, dayOfWeek, shortClock } from "@/lib/format";
import { readerZone } from "@/lib/zone";
import { shiftHref } from "../shift-row";
import { shiftName, shiftWhen, shortWhen } from "../shift-text";
import type { Place } from "../place";
import { DAY_MINUTES, minutesOf, type DayPart } from "./day-parts";

/** A bar shorter than this puts its times beside it, not in it. */
const ROOMY = 4 * 60;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
/** Every third hour is named and lined, so the names never run into each other. */
const MARKS = HOURS.filter((h) => h % 3 === 0);
const at = (m: number) => `${((m / DAY_MINUTES) * 100).toFixed(3)}%`;

/**
 * PORTAL-04: one day of the roster as a timeline from midnight to midnight, as the staff Visits day: one row per
 * person, each shift a block as long as it covers the day, so the hours nobody covers show as space. A night shift
 * from the day before starts at the left edge, square, and says "From Sun"; a shift that runs past midnight ends at
 * the right edge, square, with an arrow. A short block has its times beside it. On today a red line marks the time
 * now, and the line under the timeline says so in words. Shown from 42rem of page; the list under it stays at every
 * width.
 */
export async function DayTimeline({ parts, day, today, place, lang, t }: { parts: DayPart[]; day: string; today: string; place: Place; lang: Lang; t: PortalWords }) {
  const people = [...new Map(parts.map((p) => [p.shift.personId, p.shift.name])).entries()].sort((a, b) => a[1].localeCompare(b[1], LOCALES[lang]));

  let now: number | null = null;
  if (day === today) {
    const zone = await readerZone();
    now = minutesOf(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...(zone ? { timeZone: zone } : {}) }));
  }

  return (
    <div className="hidden flex-col gap-2 @2xl:flex">
      <Card className="overflow-x-auto">
        <div role="group" aria-label={t.dayTimeline}>
          <div className="grid grid-cols-[8rem_minmax(0,1fr)] border-b border-base-300 @4xl:grid-cols-[10rem_minmax(0,1fr)]">
            <span />
            <div className="grid grid-cols-24 text-sm text-secondary">
              {HOURS.map((h) => (
                <span key={h} className={`py-2 ps-1.5 whitespace-nowrap ${h % 3 === 0 ? "border-l border-base-300" : ""}`}>
                  {h % 3 === 0 ? shortClock(`${String(h).padStart(2, "0")}:00`, lang) : ""}
                </span>
              ))}
            </div>
          </div>
          {people.map(([id, name]) => (
            <div key={id} className="grid grid-cols-[8rem_minmax(0,1fr)] border-b border-base-300 last:border-b-0 @4xl:grid-cols-[10rem_minmax(0,1fr)]">
              <span className="truncate px-3 py-3.5 text-sm font-semibold">{name}</span>
              <div className="relative h-13">
                {MARKS.map((h) => (
                  <span key={h} aria-hidden className="absolute inset-y-0 border-l border-base-300" style={{ left: at(h * 60) }} />
                ))}
                {parts
                  .filter((p) => p.shift.personId === id)
                  .map((p) => (
                    <Bar key={p.shift.id} p={p} place={place} lang={lang} t={t} />
                  ))}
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

/** One shift on the timeline: "11 PM – 7 AM", an arrow when it runs past midnight, "From Sun" under it when it came in. */
function Bar({ p, place, lang, t }: { p: DayPart; place: Place; lang: Lang; t: PortalWords }) {
  const { shift: s } = p;
  const short = shortWhen(s, lang);
  const full = shiftWhen(s, lang, t);
  const roomy = p.to - p.from >= ROOMY;
  const times = `${short.from} – ${short.to}`;
  const from = p.carried ? t.fromDay(dayOfWeek(s.start.day, lang)) : null;
  const arrow = p.continues && <ArrowRight aria-hidden className="size-4 shrink-0" />;
  // A short bar in the evening has its times before it, one in the morning after it. They sit over the red line
  // of the time now, on the page colour, so the line never runs through the words.
  const beside = p.from >= 12 * 60 ? "right-full me-1.5 items-end" : "left-full ms-1.5 items-start";
  const edges = `${p.carried ? "rounded-s-none" : ""} ${p.continues ? "rounded-e-none" : ""}`;
  return (
    <Link
      href={p.carried ? shiftHref(s, place, place.on) : shiftHref(s, place)}
      aria-label={shiftName(s, lang, t)}
      title={`${full.from} – ${full.to} · ${s.name}`}
      className={clickableCardClasses({
        className: `absolute top-1 h-11 justify-center gap-0 leading-tight no-underline ${edges} ${roomy ? "px-2 py-0.5" : "items-center overflow-visible px-0"}`,
      })}
      style={{ left: at(p.from), width: `calc(${at(p.to)} - ${at(p.from)}${p.continues ? "" : " - 4px"})` }}
    >
      {roomy ? (
        <>
          <span className="flex items-center gap-1 text-sm tabular-nums">
            <span className="truncate">{times}</span>
            {arrow}
          </span>
          {from && <span className="truncate text-sm text-secondary">{from}</span>}
        </>
      ) : (
        <>
          {arrow}
          <span className={`absolute top-1/2 z-10 flex -translate-y-1/2 flex-col rounded-field bg-base-100 px-1 text-sm whitespace-nowrap tabular-nums ${beside}`}>
            <span>{times}</span>
            {from && <span className="text-secondary">{from}</span>}
          </span>
        </>
      )}
    </Link>
  );
}
