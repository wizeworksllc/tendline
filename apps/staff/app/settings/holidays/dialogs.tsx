"use client";

import { Button, Card, Table } from "@wizeworks/silicaui-react";
import type { Holiday, HolidaysPage } from "@tendline/contracts";
import { FormDialog, TextField } from "@/components/form-dialog";
import { formatDay, formatShortDay } from "@/lib/format";
import { words } from "@/lib/words";
import { addHoliday, copyHolidays, removeHoliday, updateHoliday } from "./actions";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function HolidayFields({ v, day, name, year }: { v: Record<string, string> | null; day?: string; name?: string; year: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,11rem)_1fr]">
      <TextField label="Date" name="day" type="date" defaultValue={v?.day ?? day ?? ""} required hint={day ? undefined : `In ${year} or later`} />
      <TextField label="Name" name="name" defaultValue={v?.name ?? name} required maxLength={80} />
    </div>
  );
}

/** PLAT-07: add a day the agency is closed. */
export function AddHolidayDialog({ year }: { year: number }) {
  return (
    <FormDialog
      trigger={<Button>Add holiday</Button>}
      title="Add a holiday"
      description="The referral clock skips it, and visits booked that day show on this list."
      action={addHoliday}
      submitLabel="Add holiday"
    >
      {(v) => <HolidayFields v={v} year={year} />}
    </FormDialog>
  );
}

export function EditHolidayDialog({ holiday, year }: { holiday: Holiday; year: number }) {
  return (
    <FormDialog
      trigger={<Button size="sm" aria-label={`Edit ${holiday.name}`}>Edit</Button>}
      title={`Edit ${holiday.name}`}
      action={updateHoliday.bind(null, holiday.id)}
      submitLabel="Save"
    >
      {(v) => <HolidayFields v={v} day={holiday.day} name={holiday.name} year={year} />}
    </FormDialog>
  );
}

export function RemoveHolidayDialog({ holiday }: { holiday: Holiday }) {
  return (
    <FormDialog
      trigger={<Button size="sm" variant="ghost" aria-label={`Remove ${holiday.name}`}>Remove</Button>}
      title={`Remove ${holiday.name}?`}
      description={`${formatDay(holiday.day)} becomes a working day again. The referral clock and hour targets count it.`}
      action={removeHoliday.bind(null, holiday.id)}
      submitLabel="Remove holiday"
      submitColor="error"
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}

/** PLAT-07: last year's holidays on this year's dates, checked before they are added. */
export function CopyHolidaysDialog({ page }: { page: HolidaysPage }) {
  const adding = page.copy.filter((h) => !h.skip).length;
  const kept = page.copy.filter((h) => h.kept && !h.skip).length;
  return (
    <FormDialog
      trigger={<Button>Copy {page.year - 1}</Button>}
      title={`Copy ${page.year - 1} holidays to ${page.year}`}
      description={
        kept
          ? `Holidays that fall on a set weekday, like Labor Day, move to that weekday. ${plural(kept, "holiday keeps its", "holidays keep their")} month and day: check ${kept === 1 ? "it" : "them"}.`
          : "Holidays that fall on a set weekday, like Labor Day, move to that weekday. A weekend date moves to the day it is observed."
      }
      action={copyHolidays.bind(null, page.year)}
      submitLabel={adding ? `Add ${plural(adding, "holiday", "holidays")}` : "Nothing to add"}
      size="lg"
      before={
        <Card>
          <Table size="sm" stack="sm">
            <thead>
              <tr>
                <th scope="col">{page.year}</th>
                <th scope="col">Holiday</th>
                <th scope="col">In {page.year - 1}</th>
                <th scope="col"><span className="sr-only">Note</span></th>
              </tr>
            </thead>
            <tbody>
              {page.copy.map((h) => (
                <tr key={h.day} className={h.skip ? "text-secondary" : undefined}>
                  <th scope="row" className="font-normal whitespace-nowrap">{formatShortDay(h.day)}</th>
                  <td data-label="Holiday">{h.name}</td>
                  <td data-label={`In ${page.year - 1}`} className="text-secondary whitespace-nowrap">{formatShortDay(h.from)}</td>
                  <td data-label="Note">{h.skip ? words.holidayCopySkip[h.skip] : h.kept ? <span className="font-semibold">Same date, check it</span> : null}</td>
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
