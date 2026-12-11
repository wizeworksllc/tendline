"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { Input, NativeSelect } from "@wizeworks/silicaui-react";
import { ChevronLeft, ChevronRight } from "@tendline/ui/icons";
import { shiftDay } from "@/lib/visits";

/**
 * The day shown, and whose visits. Both live in the address, so a view can be
 * shared and the browser's back button steps back through days.
 */
export function VisitToolbar({ day, today, staff }: { day: string; today: string; staff: { id: string; name: string }[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const dateId = useId();
  const staffId = useId();

  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    // Today is the default day; leave it out of the address.
    if (next.get("day") === today) next.delete("day");
    return next.size ? `/visits?${next}` : "/visits";
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="flex items-center gap-1">
        <Link href={href({ day: shiftDay(day, -1) })} className="btn btn-ghost btn-square" aria-label="Previous day">
          <ChevronLeft aria-hidden />
        </Link>
        <Link href={href({ day: shiftDay(day, 1) })} className="btn btn-ghost btn-square" aria-label="Next day">
          <ChevronRight aria-hidden />
        </Link>
      </div>
      {day !== today && (
        <Link href={href({ day: undefined })} className="btn">
          Today
        </Link>
      )}
      <label htmlFor={dateId} className="sr-only">Day</label>
      <Input
        id={dateId}
        type="date"
        value={day}
        onChange={(e) => e.target.value && router.push(href({ day: e.target.value }), { scroll: false })}
        className="w-auto"
      />
      <label htmlFor={staffId} className="sr-only">Consultant</label>
      <NativeSelect
        id={staffId}
        value={params.get("staff") ?? ""}
        onChange={(e) => router.replace(href({ staff: e.target.value }), { scroll: false })}
        className="basis-full sm:basis-auto sm:w-auto"
      >
        <option value="">Everyone</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </NativeSelect>
    </div>
  );
}
