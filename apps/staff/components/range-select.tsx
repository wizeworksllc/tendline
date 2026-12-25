"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { NativeSelect } from "@wizeworks/silicaui-react";

/**
 * The period a report covers. The choice lives in the address, so a report can
 * be bookmarked or sent as a link. Changing it closes any list that was open,
 * since that list belonged to the old period.
 */
export function RangeSelect({
  label,
  param,
  value,
  fallback,
  options,
  reset = [],
}: {
  label: string;
  param: string;
  value: string;
  /** The value the report uses when the address has none; it stays out of the address. */
  fallback: string;
  options: { value: string; label: string }[];
  reset?: string[];
}) {
  const router = useRouter();
  const { path: pathname, params } = usePageAddress();
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">{label}</label>
      <NativeSelect
        id={id}
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value === fallback) next.delete(param);
          else next.set(param, e.target.value);
          for (const k of reset) next.delete(k);
          router.push(next.size ? `${pathname}?${next}` : pathname);
        }}
        className="w-auto"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </NativeSelect>
    </>
  );
}
