"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { Switch } from "@wizeworks/silicaui-react";
import { TREND_RANGES, type TrendRange } from "@tendline/contracts";
import { RangeSelect } from "@/components/range-select";
import { useWords } from "@/components/lang";

/**
 * DASH-01 (D-106): one row above every graph. The range and the compare switch
 * live in the address, so a view can be bookmarked or sent as a link; both
 * apply at once.
 */
export function RangeBar({ range, from, to, compare }: { range: TrendRange; from: string; to: string; compare: boolean }) {
  const { t, f } = useWords();
  const w = t.office.reports.home;
  const router = useRouter();
  const { path: pathname, params } = usePageAddress();
  const label = useId();
  return (
    <div role="group" aria-label={w.range} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <RangeSelect
        label={w.range}
        param="months"
        value={String(range)}
        fallback={String(TREND_RANGES[0])}
        options={TREND_RANGES.toSorted((a, b) => a - b).map((n) => ({ value: String(n), label: w.last(n) }))}
      />
      <span className="text-secondary tabular-nums">{w.span(f.dateShort(from), f.dateShort(to))}</span>
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5">
        <Switch
          color="primary"
          aria-labelledby={label}
          checked={compare}
          onCheckedChange={(on) => {
            const next = new URLSearchParams(params);
            if (on) next.delete("compare");
            else next.set("compare", "off");
            router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
          }}
        />
        <span id={label}>{w.compare(range)}</span>
      </label>
    </div>
  );
}
