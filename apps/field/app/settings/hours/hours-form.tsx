"use client";

import { useActionState, useRef } from "react";
import { Alert, AlertDescription, Button } from "@wizeworks/silicaui-react";
import type { AvailabilityWindow } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { guardAction } from "@tendline/ui/app-updated";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { WeekHoursFields } from "@tendline/ui/week-hours";
import { useWords } from "@/components/lang";
import { saveMyHours } from "./actions";

/** SCHED-03: the person's week of hours, saved as a whole. */
export function HoursForm({ windows, zone }: { windows: AvailabilityWindow[]; zone: string }) {
  const { lang, f } = useWords();
  const w = hoursWords(lang).staff;
  const [state, send, pending] = useActionState(guardAction(saveMyHours), null);
  const form = useRef<HTMLFormElement>(null);
  useKeepFields(form);
  return (
    <form ref={form} action={send} className="flex flex-col gap-4">
      <WeekHoursFields lang={lang} initial={windows} zone={zone} formatTime={f.clock} />
      {state?.error && (
        <Alert color="error" variant="soft" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state?.ok && !pending && (
        <Alert color="success" variant="soft" role="status">
          <AlertDescription>{w.saved}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={pending} className="self-start max-sm:min-h-11">
        {w.save}
      </Button>
    </form>
  );
}
