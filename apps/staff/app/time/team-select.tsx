"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { NativeSelect } from "@wizeworks/silicaui-react";

/** TIME-01 (D-103): one supervisor's team, or everyone. The choice lives in the address. */
export function TeamSelect({ label, value, options, base }: { label: string; value: string; options: Array<{ value: string; label: string }>; base: string }) {
  const router = useRouter();
  const id = useId();
  return (
    <div className="flex items-center gap-3 max-sm:w-full">
      <label htmlFor={id} className="font-semibold">{label}</label>
      <NativeSelect
        id={id}
        value={value}
        onChange={(e) => router.push(e.target.value ? `${base}&team=${encodeURIComponent(e.target.value)}` : base, { scroll: false })}
        className="sm:w-56 max-sm:flex-1"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </NativeSelect>
    </div>
  );
}
