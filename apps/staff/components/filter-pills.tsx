"use client";

import { useRouter } from "next/navigation";
import { Filter, FilterItem } from "@wizeworks/silicaui-react";
import { AlertTriangle } from "@tendline/ui/icons";

export interface FilterPill {
  label: string;
  href: string;
  count: number;
  current: boolean;
  /** Draws the warning sign when the count is above zero. */
  warn?: boolean;
}

/** A row of mutually exclusive quick filters with counts, under the status tabs. The choice lives in the URL. */
export function FilterPills({ label, pills }: { label: string; pills: FilterPill[] }) {
  const router = useRouter();
  return (
    <Filter
      aria-label={label}
      color="primary"
      value={pills.find((p) => p.current)?.href}
      showReset={false}
      onValueChange={(href) => href && router.push(href)}
    >
      {pills.map((p) => (
        <FilterItem key={p.href} value={p.href}>
          {p.warn && p.count > 0 && <AlertTriangle aria-hidden />}
          {p.label} <span className="tabular-nums">{p.count}</span>
        </FilterItem>
      ))}
    </Filter>
  );
}
