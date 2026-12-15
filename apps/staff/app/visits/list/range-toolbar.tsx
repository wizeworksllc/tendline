"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { Join, NativeSelect } from "@wizeworks/silicaui-react";
import { DateField } from "@tendline/ui/date-field";
import { useWords } from "@/components/lang";

const monthStart = (isoDay: string) => `${isoDay.slice(0, 7)}-01`;
/** The last day of the month before the one `isoDay` is in. */
const lastMonth = (isoDay: string) => {
  const d = new Date(`${monthStart(isoDay)}T00:00:00Z`);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
};

/**
 * The period shown and whose visits. All of it lives in the address, so a
 * period can be shared, and the export takes the same one.
 */
export function RangeToolbar({ from, to, today, staff }: { from: string; to: string; today: string; staff: { id: string; name: string }[] }) {
  const { t: words, lang } = useWords();
  const t = words.visits.list;
  const router = useRouter();
  const params = useSearchParams();
  const fromId = useId();
  const toId = useId();
  const staffId = useId();

  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    return next.size ? `/visits/list?${next}` : "/visits/list";
  };
  const thisMonth = { from: monthStart(today), to: today };
  const previous = { from: monthStart(lastMonth(today)), to: lastMonth(today) };
  const on = (p: { from: string; to: string }) => p.from === from && p.to === to;

  return (
    <>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <span id={`${fromId}-label`} className="sr-only">{t.from}</span>
        <DateField mode="pick" lang={lang} labelledBy={`${fromId}-label`} value={from} max={to} onValueChange={(next) => next && router.push(href({ from: next }), { scroll: false })} className="min-w-0 flex-1 sm:w-auto sm:flex-none" />
        <span className="text-secondary">{t.toBetween}</span>
        <span id={`${toId}-label`} className="sr-only">{t.to}</span>
        <DateField mode="pick" lang={lang} labelledBy={`${toId}-label`} value={to} min={from} onValueChange={(next) => next && router.push(href({ to: next }), { scroll: false })} className="min-w-0 flex-1 sm:w-auto sm:flex-none" />
      </div>
      <Join aria-label={t.quick}>
        <Link href={href(thisMonth)} className={`btn join-item ${on(thisMonth) ? "btn-primary" : ""}`} aria-current={on(thisMonth) ? "true" : undefined}>
          {t.thisMonth}
        </Link>
        <Link href={href(previous)} className={`btn join-item ${on(previous) ? "btn-primary" : ""}`} aria-current={on(previous) ? "true" : undefined}>
          {t.lastMonth}
        </Link>
      </Join>
      <label htmlFor={staffId} className="sr-only">{words.visits.visits.consultant}</label>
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
    </>
  );
}
