"use client";

import { useState } from "react";
import type { ServiceUnit } from "@tendline/contracts";
import { monthsCovered } from "@tendline/domain";
import { usageWords } from "@tendline/i18n";
import { DateTextField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { FieldPair } from "@/components/record-parts";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * AUTH-01, VISIT-31 (D-153): an authorization's units and dates, and what they come to each month. The units are all of
 * them from the start to the end date; nobody types the month's number.
 */
export function AuthorizationTerms({ unit, units: startUnits, start: startDate, end: endDate, hint }: { unit: ServiceUnit | undefined; units?: string | undefined; start?: string | undefined; end?: string | undefined; hint?: string }) {
  const { lang, t, f } = useWords();
  const w = t.clients.dialogs;
  const u = usageWords(lang);
  const [units, setUnits] = useState(startUnits ?? "");
  const [start, setStart] = useState(startDate ?? "");
  const [end, setEnd] = useState(endDate ?? "");
  const total = Number(units.replace(/,/g, ""));
  const months = DAY.test(start) && DAY.test(end) && start <= end ? monthsCovered({ startDate: start, endDate: end }) : 0;
  const known = Boolean(unit) && total > 0 && months > 0;
  return (
    <>
      <TextField label={w.unitsAuthorized} name="unitsAuthorized" defaultValue={startUnits} required mono inputMode="decimal" hint={hint ?? (unit ? w.unitsAll(u.rowUnit[unit]) : w.unitsHint)} onChange={setUnits} />
      <FieldPair>
        <DateTextField mode="pick" label={w.startDate} name="startDate" defaultValue={startDate} required onChange={setStart} />
        <DateTextField mode="pick" label={w.endDate} name="endDate" defaultValue={endDate} required onChange={setEnd} />
      </FieldPair>
      <div role="status" className={known ? "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-box bg-base-200 px-4 py-3" : "sr-only"}>
        {known && unit && (
          <>
            <span className="flex flex-col">
              <span className="font-semibold">{u.eachMonth}</span>
              <span className="text-sm text-secondary">{u.divided(f.units(total, unit), f.number(months, 2))}</span>
            </span>
            <strong className="text-lg font-semibold tabular-nums">{f.units(Math.round((total / months) * 100) / 100, unit)}</strong>
          </>
        )}
      </div>
    </>
  );
}
