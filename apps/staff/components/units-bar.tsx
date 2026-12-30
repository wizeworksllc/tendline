"use client";

import type { ServiceUnit, UnitsPeriod } from "@tendline/contracts";
import { Progress } from "@wizeworks/silicaui-react";
import { unitsOf, unitsOver, unitsOverShort } from "@/lib/format";
import { useWords } from "./lang";

/**
 * AUTH-03 burn-down: units used against units authorized, in words and as a bar. sayUsed: no column heading says "used".
 * short: a narrow column, so the overage reads "27 over" and the line never wraps. period: units for each month are this
 * month's (D-177).
 */
export function UnitsBar({ used, authorized, unit, period, end, sayUsed, short }: { used: number; authorized: number; unit: ServiceUnit; period: UnitsPeriod; end?: boolean; sayUsed?: boolean; short?: boolean }) {
  const { lang } = useWords();
  const words = unitsOf(used, authorized, unit, period, lang, sayUsed);
  const over = short ? unitsOverShort(used, authorized, lang) : unitsOver(used, authorized, unit, lang);
  return (
    <div className={`flex min-w-32 flex-col gap-1${end ? " items-end" : ""}`}>
      <span className={short ? "whitespace-nowrap tabular-nums" : "tabular-nums"}>
        {words}
        {over && <span className="font-semibold text-error"> · {over}</span>}
      </span>
      <Progress
        value={Math.min(used, authorized)}
        max={authorized}
        size="xs"
        color={over ? "error" : used / authorized >= 0.9 ? "warning" : "primary"}
        aria-label={over ? `${words}, ${over}` : words}
        className={end ? "w-40" : "max-w-40"}
      />
    </div>
  );
}
