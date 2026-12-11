"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { Input, NativeSelect } from "@wizeworks/silicaui-react";
import { ChevronLeft, ChevronRight } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { shiftDay } from "@/lib/visits";

/**
 * The day shown, and whose visits. Both live in the address, so a view can be
 * shared and the browser's back button steps back through days. base: the
 * page the choices go to. regions: shown as a third filter when given.
 */
export function VisitToolbar({
  day,
  today,
  staff,
  base = "/visits",
  regions,
}: {
  day: string;
  today: string;
  staff: { id: string; name: string }[];
  base?: string;
  regions?: string[];
}) {
  const { t: words } = useWords();
  const t = words.visits.visits;
  const router = useRouter();
  const params = useSearchParams();
  const dateId = useId();
  const staffId = useId();
  const regionId = useId();

  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    // Today is the default day; leave it out of the address.
    if (next.get("day") === today) next.delete("day");
    return next.size ? `${base}?${next}` : base;
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <Link href={href({ day: shiftDay(day, -1) })} className="btn btn-ghost btn-square" aria-label={t.previousDay}>
          <ChevronLeft aria-hidden />
        </Link>
        <Link href={href({ day: shiftDay(day, 1) })} className="btn btn-ghost btn-square" aria-label={t.nextDay}>
          <ChevronRight aria-hidden />
        </Link>
      </div>
      {day !== today && (
        <Link href={href({ day: undefined })} className="btn">
          {words.common.today}
        </Link>
      )}
      <label htmlFor={dateId} className="sr-only">{t.day}</label>
      <Input
        id={dateId}
        type="date"
        value={day}
        onChange={(e) => e.target.value && router.push(href({ day: e.target.value }), { scroll: false })}
        className="w-auto"
      />
      <label htmlFor={staffId} className="sr-only">{t.consultant}</label>
      <NativeSelect
        id={staffId}
        value={params.get("staff") ?? ""}
        onChange={(e) => router.replace(href({ staff: e.target.value }), { scroll: false })}
        className="basis-full sm:basis-auto sm:w-auto"
      >
        <option value="">{words.common.everyone}</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </NativeSelect>
      {regions && regions.length > 0 && (
        <>
          <label htmlFor={regionId} className="sr-only">{t.region}</label>
          <NativeSelect
            id={regionId}
            value={params.get("region") ?? ""}
            onChange={(e) => router.replace(href({ region: e.target.value }), { scroll: false })}
            className="basis-full sm:basis-auto sm:w-auto"
          >
            <option value="">{t.allRegions}</option>
            {regions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </NativeSelect>
        </>
      )}
    </>
  );
}
