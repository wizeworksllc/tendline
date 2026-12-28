// SCHED-04: the times that suit an individual and the times to avoid, on the
// visit form, so the person books inside them without opening the individual's
// record first. Nothing shows when none are set.
import type { ClientAvailabilityWindow } from "@tendline/contracts";
import { hoursWords, LOCALES, terms, type Lang } from "@tendline/i18n";
import { dayRuns, weekLines, zoneName } from "./week-lines.ts";

/** `zone` is the agency's clock when it is not the reader's (D-80), so the times say whose clock they are on. */
export function ClientTimes({ lang, name, windows, zone, range }: { lang: Lang; name: string; windows: readonly ClientAvailabilityWindow[]; zone: string | null; range: (from: string, to: string) => string }) {
  const w = hoursWords(lang);
  const day = terms(lang).weekdayShort;
  const line = (kind: ClientAvailabilityWindow["kind"]) =>
    dayRuns(weekLines(windows.filter((x) => x.kind === kind), range))
      .map((r) => `${r.first === r.last ? day[r.first] : w.facility.days(day[r.first], day[r.last])}, ${r.times}`)
      .join("; ");
  const good = line("suits");
  const avoid = line("avoid");
  if (!good && !avoid) return null;
  return (
    // slop-ok: a box in a form, where a Card would be a second surface
    <div role="status" className="flex flex-col gap-0.5 rounded-field border border-base-300 px-4 py-2.5 text-sm">
      {good && <p><strong className="font-semibold">{w.client.goodFor(name)}</strong> {good}</p>}
      {avoid && <p><strong className="font-semibold">{w.client.avoidFor(name)}</strong> {avoid}</p>}
      {zone && <p className="text-secondary">{w.editor.agencyTime(zoneName(zone, LOCALES[lang]))}</p>}
    </div>
  );
}
