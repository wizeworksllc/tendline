"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { Label, NativeSelect } from "@wizeworks/silicaui-react";

/** Picks the month the table counts. The month is in the address, so it can be shared. */
export function MonthSelect({ month, months }: { month: string; months: { value: string; label: string }[] }) {
  const router = useRouter();
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className="whitespace-nowrap">Month</Label>
      <NativeSelect id={id} value={month} onChange={(e) => router.push(`/usage?month=${e.target.value}`)} className="min-w-0 flex-1 sm:w-44 sm:flex-none">
        {months.map((m) => (
          <option key={m.value} value={m.value}>{m.label}</option>
        ))}
      </NativeSelect>
    </div>
  );
}
