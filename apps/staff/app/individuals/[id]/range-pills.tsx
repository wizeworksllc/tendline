"use client";

import { useRouter } from "next/navigation";
import { Filter, FilterItem } from "@wizeworks/silicaui-react";

/**
 * Mutually exclusive choices for what a tab shows, as pills. The choice lives in the URL.
 * `pairs`: on a phone, short labels of one length sit two by two. Long labels wrap on their own width.
 */
export function RangePills({ label, options, pairs = false }: { label: string; pairs?: boolean; options: { label: string; href: string; current: boolean }[] }) {
  const router = useRouter();
  return (
    <Filter
      aria-label={label}
      color="primary"
      className={pairs ? "max-sm:grid max-sm:w-full max-sm:grid-cols-2" : undefined}
      value={options.find((o) => o.current)?.href}
      showReset={false}
      onValueChange={(href) => href && router.push(href)}
    >
      {options.map((o) => (
        <FilterItem key={o.href} value={o.href} className={pairs ? "max-sm:justify-center max-sm:px-1 max-sm:text-sm" : "max-sm:text-sm"}>{o.label}</FilterItem>
      ))}
    </Filter>
  );
}
