"use client";

// SCHED-03, SCHED-04: a week of times to edit, one row a stretch of a day, in
// the staff app's dialogs and the consultant app's My hours. Each row sends
// weekday, starts, ends (and kind, for a client) under those names, in order,
// so a server action reads them with FormData.getAll.
import { useId, useState } from "react";
import { Button, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { CLIENT_AVAILABILITY_KINDS, WEEKDAYS, type AvailabilityWindow, type ClientAvailabilityKind, type Weekday } from "@tendline/contracts";
import { hoursWords, LOCALES, terms, type Lang } from "@tendline/i18n";
import { Plus, Trash2 } from "../../icons.ts";
import { zoneName } from "./week-lines.ts";

type Row = AvailabilityWindow & { key: number; kind?: ClientAvailabilityKind };

/**
 * The rows, an Add button, and a line naming the agency's clock (D-80).
 * `withKind` adds a Suits / Avoid choice to each row (a client's times).
 */
export function WeekHoursFields({
  lang,
  initial,
  withKind = false,
  zone,
  formatTime,
}: {
  lang: Lang;
  initial: Array<AvailabilityWindow & { kind?: ClientAvailabilityKind }>;
  withKind?: boolean;
  zone: string;
  /** "09:00" as the reader reads a time ("9:00 AM"). */
  formatTime: (hhmm: string) => string;
}) {
  const w = hoursWords(lang).editor;
  const k = terms(lang);
  const id = useId();
  const [next, setNext] = useState(initial.length);
  const [rows, setRows] = useState<Row[]>(() => initial.map((r, i) => ({ ...r, key: i })));
  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const add = () => {
    const last = rows.at(-1);
    const weekday = (last ? Math.min(7, last.weekday + 1) : 1) as Weekday;
    setRows((all) => [...all, { key: next, weekday, starts: last?.starts ?? "09:00", ends: last?.ends ?? "17:00", ...(withKind ? { kind: "suits" as const } : {}) }]);
    setNext((n) => n + 1);
  };
  const grid = withKind ? "@xl:grid-cols-[minmax(7rem,1fr)_9rem_9rem_minmax(7rem,1fr)_auto]" : "@xl:grid-cols-[minmax(8rem,1fr)_9rem_9rem_auto]";

  return (
    <fieldset className="@container flex flex-col gap-3">
      <legend className="mb-1 font-semibold">{w.legend}</legend>
      {rows.length === 0 && <p className="text-sm text-secondary">{w.empty}</p>}
      <ul className="flex flex-col gap-3">
        {rows.map((r) => {
          const bad = r.ends <= r.starts;
          return (
            <li key={r.key} className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 border-b border-base-300 pb-3 last:border-0 ${grid}`}>
              <div className="col-span-2 flex flex-col gap-1.5 @xl:col-span-1">
                <Label htmlFor={`${id}-${r.key}-day`}>{w.day}</Label>
                <NativeSelect id={`${id}-${r.key}-day`} name="weekday" value={r.weekday} onChange={(e) => change(r.key, { weekday: Number(e.target.value) as Weekday })}>
                  {WEEKDAYS.map((d) => (
                    <option key={d} value={d}>{k.weekday[d]}</option>
                  ))}
                </NativeSelect>
              </div>
              {/* Narrow: From and To share the whole row, not the row less the remove button, so a time such as 07:30 AM fits on a phone. Wide: they join the row's grid. */}
              <div className="col-span-full grid grid-cols-2 gap-2 @xl:contents">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-${r.key}-from`}>{w.from}</Label>
                <input id={`${id}-${r.key}-from`} className="input" type="time" name="starts" value={r.starts} required onChange={(e) => change(r.key, { starts: e.target.value })} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-${r.key}-to`}>{w.to}</Label>
                <input
                  id={`${id}-${r.key}-to`}
                  className="input"
                  type="time"
                  name="ends"
                  value={r.ends}
                  required
                  aria-invalid={bad}
                  aria-describedby={bad ? `${id}-${r.key}-bad` : undefined}
                  onChange={(e) => change(r.key, { ends: e.target.value })}
                />
              </div>
              </div>
              {withKind && (
                <div className="col-span-2 flex flex-col gap-1.5 @xl:col-span-1">
                  <Label htmlFor={`${id}-${r.key}-kind`}>{w.kind}</Label>
                  <NativeSelect id={`${id}-${r.key}-kind`} name="kind" value={r.kind ?? "suits"} onChange={(e) => change(r.key, { kind: e.target.value as ClientAvailabilityKind })}>
                    {CLIENT_AVAILABILITY_KINDS.map((kind) => (
                      <option key={kind} value={kind}>{k.clientAvailabilityKind[kind]}</option>
                    ))}
                  </NativeSelect>
                </div>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="col-start-3 row-start-1 justify-self-end max-sm:size-11 @xl:col-start-auto @xl:row-start-auto"
                aria-label={w.remove(k.weekday[r.weekday], formatTime(r.starts), formatTime(r.ends))}
                onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
              >
                <Trash2 aria-hidden />
              </Button>
              {bad && <p id={`${id}-${r.key}-bad`} className="col-span-full text-sm text-error">{w.endsBeforeStart}</p>}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" size="sm" onClick={add}>
          <Plus aria-hidden />
          {w.add}
        </Button>
        <span className="text-sm text-secondary">{w.agencyTime(zoneName(zone, LOCALES[lang]))}</span>
      </div>
    </fieldset>
  );
}
