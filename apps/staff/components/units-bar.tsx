"use client";

import type { ServiceUnit } from "@tendline/contracts";
import { Progress } from "@wizeworks/silicaui-react";
import { unitsOf } from "@/lib/format";
import { useWords } from "./lang";

/** AUTH-03 burn-down: units used against units authorized, in words and as a bar. */
export function UnitsBar({ used, authorized, unit, end }: { used: number; authorized: number; unit: ServiceUnit; end?: boolean }) {
  const { lang } = useWords();
  const words = unitsOf(used, authorized, unit, lang);
  return (
    <div className={`flex min-w-32 flex-col gap-1${end ? " items-end" : ""}`}>
      <span className="tabular-nums">{words}</span>
      <Progress
        value={Math.min(used, authorized)}
        max={authorized}
        size="xs"
        color={used / authorized >= 0.9 ? "warning" : "primary"}
        aria-label={words}
        className={end ? "w-40" : "max-w-40"}
      />
    </div>
  );
}
