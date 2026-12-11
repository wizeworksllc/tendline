"use client";

import { useRouter } from "next/navigation";
import { Filter, FilterItem } from "@wizeworks/silicaui-react";

/** Mutually exclusive choices for what a tab shows, as pills. The choice lives in the URL. */
export function RangePills({ label, options }: { label: string; options: { label: string; href: string; current: boolean }[] }) {
  const router = useRouter();
  return (
    <Filter
      aria-label={label}
      color="primary"
      value={options.find((o) => o.current)?.href}
      showReset={false}
      onValueChange={(href) => href && router.push(href)}
    >
      {options.map((o) => (
        <FilterItem key={o.href} value={o.href}>{o.label}</FilterItem>
      ))}
    </Filter>
  );
}
