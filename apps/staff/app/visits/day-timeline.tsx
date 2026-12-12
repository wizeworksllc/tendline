import Link from "next/link";
import { Card } from "@wizeworks/silicaui-react";
import type { VisitSummary } from "@tendline/contracts";
import { LOCALES } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";
import { clientInitials } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { visitState } from "@/lib/visits";
import { readerZone } from "@/lib/zone";

/** Each status tone as a block colour. The block also names its status, so colour is never the only sign. */
const TONE: Record<Tone, string> = {
  ok: "border-success/30 bg-success/10",
  waiting: "border-info/30 bg-info/10",
  warning: "border-warning/40 bg-warning/15",
  error: "border-error/30 bg-error/10",
  muted: "border-base-300 bg-base-100",
};

const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * VISIT-01: one day as a timeline, one row per consultant from 7 AM to 6 PM (wider
 * when a visit falls outside), each visit a block as long as it is booked for.
 * On today a line marks the time now. Shown from 1280 px; the table below it
 * stays, with what each check found. Below 1280 px the table is the whole view, as on the week board.
 */
export async function DayTimeline({ visits, day, today }: { visits: VisitSummary[]; day: string; today: string }) {
  const { lang, t: words, f } = await getWords();
  const t = words.visits.visits.timeline;
  const onDay = visits.filter((v) => v.scheduledStart.day === day);
  if (!onDay.length) return null;

  const start = (v: VisitSummary) => minutesOf(v.scheduledStart.time);
  // A visit that runs past midnight ends on the timeline's right edge.
  const end = (v: VisitSummary) => (v.scheduledEnd.day === day ? minutesOf(v.scheduledEnd.time) : 24 * 60);
  const first = Math.min(7, ...onDay.map((v) => Math.floor(start(v) / 60)));
  const last = Math.max(18, ...onDay.map((v) => Math.ceil(end(v) / 60)));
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
          <div className="grid grid-cols-[11rem_minmax(0,1fr)] border-b border-base-300">
            <span />
            <div className="grid text-sm text-secondary" style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }}>
              {hours.map((h) => (
                <span key={h} className="border-l border-base-300 py-2 ps-1.5">
                  {hourLabel(h)}
                </span>
              ))}
            </div>
          </div>
          {people.map(([id, name]) => (
            <div key={id} className="grid grid-cols-[11rem_minmax(0,1fr)] border-b border-base-300 last:border-b-0">
              <Link href={`/visits?staff=${id}${day === today ? "" : `&day=${day}`}`} className="link link-hover truncate px-3 py-3.5 text-sm font-semibold">
                {name}
              </Link>
              <div className="relative h-13">
                {onDay
                  .filter((v) => v.staff.id === id)
                  .map((v) => {
                    const state = visitState(v, lang);
                    const initials = clientInitials(v.client);
                    return (
                      <Link
                        key={v.id}
                        href={`/visits/${v.id}`}
                        aria-label={t.block(initials, state.text, f.clock(v.scheduledStart.time), f.clock(v.scheduledEnd.time))}
                        title={`${f.clock(v.scheduledStart.time)}–${f.clock(v.scheduledEnd.time)} · ${initials} · ${state.text}`}
                        className={`absolute inset-y-1.5 flex items-center rounded-field border px-2 text-sm text-base-content no-underline hover:brightness-95 ${TONE[state.tone]}`}
                        style={{ left: at(start(v)), width: `max(calc(${at(end(v))} - ${at(start(v))} - 4px), 2.5rem)` }}
                      >
                        <span className="truncate">
                          {initials} · {state.text}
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
      <p className="text-sm text-secondary">{nowText ? `${t.now(nowText)} ${t.key}` : t.key}</p>
    </div>
  );
}
