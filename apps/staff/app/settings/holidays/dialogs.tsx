"use client";

import { Button, Card, Table } from "@wizeworks/silicaui-react";
import { HOLIDAY_POLICIES, type Holiday, type HolidayPolicy, type HolidaysPage } from "@tendline/contracts";
import { ChoiceField, FormDialog, DateTextField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RowButton } from "@/components/settings/section";
import { addHoliday, copyHolidays, removeHoliday, updateHoliday } from "./actions";

function HolidayFields({ v, day, name, policy, year }: { v: Record<string, string> | null; day?: string; name?: string; policy?: HolidayPolicy; year: number }) {
  const { t, terms } = useWords();
  const s = t.settings;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,11rem)_1fr]">
      <DateTextField mode="pick" label={s.holidays.date} name="day" defaultValue={v?.day ?? day ?? ""} required hint={day ? undefined : s.holidays.inYearOrLater(year)} />
      <TextField label={s.name} name="name" defaultValue={v?.name ?? name} required maxLength={80} />
      {/* PLAT-07: what may be booked that day. */}
      <div className="sm:col-span-2">
        <ChoiceField
          label={s.holidays.policy}
          name="policy"
          options={Object.fromEntries(HOLIDAY_POLICIES.map((p) => [p, terms.holidayPolicy[p]]))}
          defaultValue={v?.policy ?? policy ?? "crisis_only"}
          hint={s.holidays.policyText}
        />
      </div>
    </div>
  );
}

/** PLAT-07: add a day the agency is closed. */
export function AddHolidayDialog({ year }: { year: number }) {
  const { t } = useWords();
  const w = t.settings.holidays;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.add}</Button>}
      title={w.addTitle}
      description={w.addText}
      action={addHoliday}
      submitLabel={w.add}
    >
      {(v) => <HolidayFields v={v} year={year} />}
    </FormDialog>
  );
}

export function EditHolidayDialog({ holiday, year }: { holiday: Holiday; year: number }) {
  const { t } = useWords();
  const s = t.settings;
  return (
    <FormDialog
      trigger={<RowButton>{holiday.name}</RowButton>}
      title={s.editNamed(holiday.name)}
      action={updateHoliday.bind(null, holiday.id)}
      submitLabel={t.common.save}
    >
      {(v) => <HolidayFields v={v} day={holiday.day} name={holiday.name} policy={holiday.policy} year={year} />}
    </FormDialog>
  );
}

export function RemoveHolidayDialog({ holiday }: { holiday: Holiday }) {
  const { t, f } = useWords();
  const s = t.settings;
  return (
    <FormDialog
      trigger={<Button size="sm" className="row-link-over max-sm:min-h-11" aria-label={s.removeField(holiday.name)}>{t.common.remove}</Button>}
      title={s.removeNamed(holiday.name)}
      description={s.holidays.removeText(f.date(holiday.day))}
      action={removeHoliday.bind(null, holiday.id)}
      submitLabel={s.holidays.removeHoliday}
      submitColor="error"
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}

/** PLAT-07: last year's holidays on this year's dates, checked before they are added. */
export function CopyHolidaysDialog({ page }: { page: HolidaysPage }) {
  const { t, terms, f } = useWords();
  const w = t.settings.holidays;
  const adding = page.copy.filter((h) => !h.skip).length;
  const kept = page.copy.filter((h) => h.kept && !h.skip).length;
  const from = page.year - 1;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.copy}</Button>}
      title={w.copyTitle(from, page.year)}
      description={kept ? w.copyKept(kept) : w.copyText}
      action={copyHolidays.bind(null, page.year)}
      submitLabel={adding ? w.addN(adding) : w.nothingToAdd}
      size="lg"
      before={
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{page.year}</th>
                <th scope="col">{w.holiday}</th>
                <th scope="col">{w.inYear(from)}</th>
                <th scope="col"><span className="sr-only">{w.note}</span></th>
              </tr>
            </thead>
            <tbody>
              {page.copy.map((h) => (
                <tr key={h.day} className={h.skip ? "text-secondary" : undefined}>
                  <th scope="row" className="font-normal whitespace-nowrap">{f.dateShort(h.day)}</th>
                  <td data-label={w.holiday}>{h.name}</td>
                  <td data-label={w.inYear(from)} className="text-secondary whitespace-nowrap">{f.dateShort(h.from)}</td>
                  <td data-label={w.note}>{h.skip ? terms.holidayCopySkip[h.skip] : h.kept ? <span className="font-semibold">{w.sameDate}</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      }
    >
      {() => null}
    </FormDialog>
  );
}
