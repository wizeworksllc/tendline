"use client";

import { useRouter } from "next/navigation";
import { Filter, FilterItem, ScrollStrip } from "@wizeworks/silicaui-react";
import { AlertTriangle } from "@tendline/ui/icons";
import { useWords } from "./lang";

export interface FilterPill {
  label: string;
  href: string;
  count: number;
  current: boolean;
  /** Draws the warning sign when the count is above zero. */
  warn?: boolean;
}

/**
 * A row of mutually exclusive quick filters with counts, under the status tabs. The choice lives in the URL.
 * Always one row: where the pills do not fit (a phone), the row scrolls and says so with its own
 * controls, so the list below starts higher (page review S08).
 */
export function FilterPills({ label, pills }: { label: string; pills: FilterPill[] }) {
  const router = useRouter();
  const { t } = useWords();
  return (
    <ScrollStrip label={t.shared.filterPills} size="sm">
    <Filter
      aria-label={label}
      color="primary"
      value={pills.find((p) => p.current)?.href}
      showReset={false}
      onValueChange={(href) => href && router.push(href)}
      className="flex-nowrap"
    >
      {pills.map((p) => (
        <FilterItem key={p.href} value={p.href}>
          {p.warn && p.count > 0 && <AlertTriangle aria-hidden />}
          {p.label} <span className="tabular-nums">{p.count}</span>
        </FilterItem>
      ))}
    </Filter>
    </ScrollStrip>
  );
}
