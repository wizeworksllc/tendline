"use client";

import { Button, Checkbox } from "@wizeworks/silicaui-react";
import type { CalendarProvider, CalendarSyncSettings } from "@tendline/contracts";
import { calendarSyncWords } from "@tendline/i18n";
import { CheckboxesField, FormDialog, picked } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateCalendarSync } from "./actions";

/** CAL-01: turn calendar sync on or off for staff, and choose the providers. A provider this server can't connect yet says so. */
export function EditCalendarSyncDialog({ settings, choices }: { settings: CalendarSyncSettings; choices: CalendarProvider[] }) {
  const { lang, t, terms } = useWords();
  const w = calendarSyncWords(lang).agency;
  const options = Object.fromEntries(choices.map((p) => [p, settings.available.includes(p) ? terms.calendarProvider[p] : `${terms.calendarProvider[p]} (${w.notOnServer})`]));
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.editTitle}>{t.common.edit}</Button>} title={w.editTitle} description={w.editText} action={updateCalendarSync} submitLabel={t.common.save} size="sm">
      {(v) => (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Checkbox name="enabled" defaultChecked={v ? v.enabled === "on" : settings.enabled} color="primary">
              {w.allow}
            </Checkbox>
            <p className="field-description">{w.allowHint}</p>
          </div>
          <CheckboxesField legend={w.providerLegend} name="providers" options={options} checked={v ? picked(v.providers) : settings.providers} />
        </div>
      )}
    </FormDialog>
  );
}
