"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Fieldset, FieldsetLegend, Input, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { OnCallWeek } from "@tendline/contracts";
import { Plus, Trash2 } from "@tendline/ui/icons";
import { DateField } from "@tendline/ui/date-field";
import { FormDialog } from "@/components/form-dialog";
import { shiftDay } from "@/lib/visits";
import { span, weekLabel } from "@/lib/crisis";
import { useWords } from "@/components/lang";
import { saveRoster } from "./actions";

interface Row {
  key: number;
  staffId: string;
  /** The deactivated person who held this shift. */
  was?: string;
  startDay: string;
  startTime: string;
  endDay: string;
  endTime: string;
}

/** CRISIS-01: who is on call, shift by shift, for one week. Shifts that have ended are shown but stay as they were. */
export function RosterDialog({ week, staff }: { week: OnCallWeek; staff: Array<{ id: string; name: string }> }) {
  const { lang, t } = useWords();
  const w = t.office.crisis.rosterDialog;
  const start = (): Row[] =>
    week.shifts
      .filter((s) => !s.past && s.start.day >= week.week)
      // A deactivated person can't be on call: their shift asks for someone else.
      .map((s, i) => ({ key: i, staffId: s.active ? s.staff.id : "", was: s.active ? undefined : s.staff.name, startDay: s.start.day, startTime: s.start.time, endDay: s.end.day, endTime: s.end.time }));
  const [rows, setRows] = useState<Row[]>(start);
  const [next, setNext] = useState(1000);
  const [added, setAdded] = useState<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (added !== null) list.current?.querySelector<HTMLElement>(`[data-row="${added}"] select`)?.focus();
  }, [added]);
  // React resets the form after each save. Inputs keep their value, but a select goes back to its first option, so put the picks back.
  useEffect(() => {
    const form = list.current?.closest("form");
    const restore = () =>
      requestAnimationFrame(() => {
        for (const r of rows) {
          const select = list.current?.querySelector<HTMLSelectElement>(`[data-row="${r.key}"] select`);
          if (select) select.value = r.staffId;
        }
      });
    form?.addEventListener("reset", restore);
    return () => form?.removeEventListener("reset", restore);
  });
  const set = (key: number, change: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const ended = week.shifts.filter((s) => s.past && s.start.day >= week.week);
  const add = () => {
    const last = rows.at(-1);
    // A new shift starts where the last one ends and runs a day, so a week is quick to fill.
    // A half-typed or impossible end (a five-digit year) starts the new shift at the first gap instead of breaking the button.
    const usable = last && /^\d{4}-\d{2}-\d{2}$/.test(last.endDay) && /^\d{2}:\d{2}$/.test(last.endTime);
    const from = usable ? { day: last.endDay, time: last.endTime } : (week.gaps[0]?.start ?? { day: week.week, time: "08:00" });
    const row: Row = { key: next, staffId: "", startDay: from.day, startTime: from.time, endDay: shiftDay(from.day, 1), endTime: from.time };
    setRows((all) => [...all, row]);
    setAdded(next);
    setNext((n) => n + 1);
  };

  return (
    <FormDialog
      trigger={<Button>{w.edit}</Button>}
      title={t.office.crisis.roster(weekLabel(week.week, lang))}
      description={w.text}
      action={saveRoster.bind(null, week.week)}
      submitLabel={w.save}
      size="xl"
      before={
        ended.length ? (
          <p className="text-secondary">
            {w.ended(ended.map((s) => `${span(s, lang)}, ${s.staff.name}`).join("; "))}
          </p>
        ) : undefined
      }
    >
      {() => (
        <div ref={list} className="flex flex-col gap-4 lg:gap-3">
          {rows.length === 0 && <p className="text-secondary">{w.none}</p>}
          {rows.map((r, i) => (
            // One line per shift on wide screens. Below lg the picker and remove share a line, then From and To.
            <Fieldset
              key={r.key}
              data-row={r.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 lg:grid-cols-[minmax(9rem,1fr)_auto_auto_auto] lg:items-end"
            >
              <FieldsetLegend className="sr-only">{w.shift(i + 1)}</FieldsetLegend>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`who-${r.key}`}>{w.onCall}</Label>
                <NativeSelect id={`who-${r.key}`} name="staffId" value={r.staffId} onChange={(e) => set(r.key, { staffId: e.target.value })} required>
                  <option value="">{w.chooseWho}</option>
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </NativeSelect>
                {r.was && !r.staffId && <span className="text-sm text-secondary">{t.office.crisis.wasOff(r.was)}</span>}
              </div>
              <Button
                type="button"
                variant="ghost"
                className="self-end lg:order-last"
                aria-label={w.remove(i + 1)}
                onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
              >
                <Trash2 aria-hidden />
              </Button>
              {(["start", "end"] as const).map((edge) => (
                <div key={edge} className="col-span-2 flex flex-col gap-1.5 lg:col-span-1">
                  <Label id={`${edge}-${r.key}-label`}>{edge === "start" ? w.from : w.to}</Label>
                  <div className="flex gap-1.5">
                    <DateField
                      mode="pick"
                      lang={lang}
                      labelledBy={`${edge}-${r.key}-label`}
                      className="min-w-0 flex-1 lg:w-40 lg:flex-none"
                      name={`${edge}Day`}
                      value={r[`${edge}Day`]}
                      onValueChange={(day) => set(r.key, { [`${edge}Day`]: day })}
                      placeholder={t.shared.form.pickDate}
                      required
                    />
                    <Input
                      type="time"
                      className="w-36 shrink-0"
                      name={`${edge}Time`}
                      aria-label={edge === "start" ? w.startTime(i + 1) : w.endTime(i + 1)}
                      value={r[`${edge}Time`]}
                      onChange={(e) => set(r.key, { [`${edge}Time`]: e.target.value })}
                      required
                    />
                  </div>
                </div>
              ))}
            </Fieldset>
          ))}
          <div>
            <Button type="button" size="sm" onClick={add} disabled={rows.length >= 40}>
              <Plus aria-hidden />
              {w.add}
            </Button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}
