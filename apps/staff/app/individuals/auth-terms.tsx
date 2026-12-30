"use client";

import { useState } from "react";
import type { ServiceUnit, UnitsPeriod } from "@tendline/contracts";
import { monthsCovered } from "@tendline/domain";
import { usageWords } from "@tendline/i18n";
import { DateTextField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { FieldPair } from "@/components/record-parts";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * AUTH-01, VISIT-31 (D-153, D-177): an authorization's units and dates. Its Regional Center writes the units for each
 * month, or for all the dates; for all the dates the form shows what they come to each month, so nobody types it.
 * D-178: the approved units, at most the units authorized, are what staff may use.
 */
export function AuthorizationTerms({ unit, period, units: startUnits, approved, start: startDate, end: endDate, hint }: { unit: ServiceUnit | undefined; period: UnitsPeriod | undefined; units?: string | undefined; approved?: string | undefined; start?: string | undefined; end?: string | undefined; hint?: string }) {
  const { lang, t, f } = useWords();
  const w = t.clients.dialogs;
  const u = usageWords(lang);
  const [units, setUnits] = useState(startUnits ?? "");
  const [start, setStart] = useState(startDate ?? "");
  const [end, setEnd] = useState(endDate ?? "");
  const total = Number(units.replace(/,/g, ""));
  const months = DAY.test(start) && DAY.test(end) && start <= end ? monthsCovered({ startDate: start, endDate: end }) : 0;
  const known = period === "total" && Boolean(unit) && total > 0 && months > 0;
  const said = unit ? (period === "month" ? w.unitsMonth(u.rowUnit[unit]) : w.unitsAll(u.rowUnit[unit])) : w.unitsHint;
  return (
    <>
      <FieldPair>
        <TextField label={w.unitsAuthorized} name="unitsAuthorized" defaultValue={startUnits} required mono inputMode="decimal" hint={hint ?? said} onChange={setUnits} />
        <TextField label={w.unitsApproved} name="unitsApproved" defaultValue={approved} required mono inputMode="decimal" hint={w.unitsApprovedHint} />
      </FieldPair>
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
