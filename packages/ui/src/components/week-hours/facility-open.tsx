"use client";

// D-127: the hours a facility is open, under the facility on a booking form
// (the staff app's Schedule a visit and Schedule session, the consultant app's
// Book visits and Change visit). Nothing shows when none are set: it is open
// at any time.
import type { AvailabilityWindow } from "@tendline/contracts";
import { hoursWords, LOCALES, terms, type Lang } from "@tendline/i18n";
import { dayRuns, weekLines, zoneName } from "./week-lines.ts";

/** `zone` is the agency's clock when it is not the reader's (D-80). */
export function FacilityOpen({ lang, windows, zone, range }: { lang: Lang; windows: readonly AvailabilityWindow[]; zone: string | null; range: (from: string, to: string) => string }) {
  const hw = hoursWords(lang);
  const w = hw.facility;
  const day = terms(lang).weekdayShort;
  const runs = dayRuns(weekLines(windows, range));
  if (!runs.length) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <p className="font-semibold text-base-content">{w.open}</p>
      <ul className="flex flex-col gap-0.5 text-base-content">
        {runs.map((r) => (
          <li key={r.first}>{`${r.first === r.last ? day[r.first] : w.days(day[r.first], day[r.last])}: ${r.times}`}</li>
        ))}
      </ul>
      <p>
        {w.bookingHint}
        {zone && ` ${hw.editor.agencyTime(zoneName(zone, LOCALES[lang]))}`}
      </p>
    </div>
  );
}
