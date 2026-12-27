"use client";

// SCHED-04: the times that suit an individual and the times to avoid, shown
// under the individual on a booking form (the staff app's Schedule a visit,
// the consultant app's Book visits), so the person books inside them without
// opening the individual's record first. Nothing shows when none are set.
import { PageNote } from "../page-note/page-note.tsx";
import { AlertContent, AlertDescription, AlertTitle } from "@wizeworks/silicaui-react";
import type { ClientAvailabilityWindow } from "@tendline/contracts";
import { hoursWords, LOCALES, terms, type Lang } from "@tendline/i18n";
import { Clock } from "../../icons.ts";
import { clientWeekLines, zoneName } from "./week-lines.ts";

/** `zone` is the agency's clock when it is not the reader's (D-80), so the times say whose clock they are on. */
export function ClientTimes({ lang, windows, zone, range }: { lang: Lang; windows: readonly ClientAvailabilityWindow[]; zone: string | null; range: (from: string, to: string) => string }) {
  const w = hoursWords(lang);
  const days = terms(lang).weekday;
  const lines = clientWeekLines(windows, range, w.client);
  if (!lines.length) return null;
  return (
    <PageNote color="info" role="status" icon={<Clock aria-hidden />}>
      <AlertContent className="@container gap-2">
        <AlertTitle>{w.client.title}</AlertTitle>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm @sm:grid-cols-[max-content_1fr]">
          {lines.map((l) => (
            <div key={l.weekday} className="contents">
              <dt className="font-semibold">{days[l.weekday]}</dt>
              <dd className="mb-1 @sm:mb-0">
                {l.parts.map((p) => (
                  <span key={p} className="block">{p}</span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <AlertDescription>
          {w.client.bookingHint}
          {zone && ` ${w.editor.agencyTime(zoneName(zone, LOCALES[lang]))}`}
        </AlertDescription>
      </AlertContent>
    </PageNote>
  );
}
