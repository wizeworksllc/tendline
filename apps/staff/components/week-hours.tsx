"use client";

// SCHED-03, SCHED-04: the dialog that edits a week of times, for a staff
// member (their hours), a client (times that suit and times to avoid) or a
// facility (the hours it is open, D-127).
import { Button } from "@wizeworks/silicaui-react";
import type { AvailabilityWindow, ClientAvailabilityKind } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { WeekHoursFields } from "@tendline/ui/week-hours";
import type { FormState } from "@/lib/form-state";
import { FormDialog } from "./form-dialog";
import { useWords } from "./lang";

export function WeekHoursDialog({
  who,
  windows,
  zone,
  action,
}: {
  who: "staff" | "client" | "facility";
  windows: Array<AvailabilityWindow & { kind?: ClientAvailabilityKind }>;
  zone: string;
  action: (prev: FormState, form: FormData) => Promise<FormState>;
}) {
  const { lang, t, f } = useWords();
  const w = hoursWords(lang)[who];
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{w.edit}</Button>} title={w.editTitle} description={w.editText} action={action} submitLabel={t.common.saveChanges} size="lg">
      {() => <WeekHoursFields lang={lang} initial={windows} withKind={who === "client"} zone={zone} formatTime={f.clock} />}
    </FormDialog>
  );
}
