"use client";

import { useState } from "react";
import { DateField } from "@tendline/ui/date-field";
import { OnePick } from "@/components/crisis/picks";
import { useWords } from "@/components/lang";
import { quickDays } from "@/lib/tasks";

const PICK = "pick";

/** TASK-01: the day a task is due: one tap for the near days, the calendar for the rest. */
export function DayPick({ label, value, today, onPick }: { label: string; value: string; today: string; onPick: (day: string) => void }) {
  const { lang, t } = useWords();
  const w = t.tasks;
  const near = quickDays(today);
  const [calendar, setCalendar] = useState(value !== "" && !near.some((x) => x.day === value));
  return (
    <div className="flex flex-col gap-3">
      <OnePick
        label={label}
        value={calendar ? PICK : value || null}
        choices={[...near.map((x) => ({ value: x.day, text: w.day[x.key] })), { value: PICK, text: w.day.pick }]}
        onPick={(v) => {
          setCalendar(v === PICK);
          if (v !== PICK) onPick(v);
        }}
      />
      {calendar && <DateField mode="pick" lang={lang} size="lg" aria-label={w.pickDay} min={today} placeholder={w.pickDay} value={value} onValueChange={onPick} />}
    </div>
  );
}
