"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { useId } from "react";
import { NativeSelect } from "@wizeworks/silicaui-react";
import { DateField } from "@tendline/ui/date-field";
import { ChevronLeft, ChevronRight } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { shiftDay } from "@/lib/visits";
import { RegionFilter } from "./region-filter";

/**
 * The day shown, and whose visits. Both live in the address, so a view can be
 * shared and the browser's back button steps back through days. base: the
 * page the choices go to. regions: the Region filter (VISIT-01), when given.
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
  const { t: words, lang } = useWords();
  const t = words.visits.visits;
  const router = useRouter();
  const { params } = usePageAddress();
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
      <span id={`${dateId}-label`} className="sr-only">{t.day}</span>
      <DateField
        mode="pick"
        lang={lang}
        labelledBy={`${dateId}-label`}
        value={day}
        onValueChange={(next) => next && router.push(href({ day: next }), { scroll: false })}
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
      {regions && <RegionFilter regions={regions} />}
    </>
  );
}
