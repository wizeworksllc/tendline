import Link from "next/link";
import type { PortalShift } from "@tendline/contracts";
import type { Lang, PortalWords } from "@tendline/i18n";
import { ChevronRight } from "@tendline/ui/icons";
import { placeQuery, type Place } from "./place";
import { shiftName, shiftWhen } from "./shift-text";

/** The page of a shift, opened from a view: its way back returns to that view at the shift's day. */
export const shiftHref = (s: PortalShift, place: Place) => `/shifts/${s.id}?${placeQuery({ ...place, on: s.start.day })}`;

/**
 * PORTAL-04: one shift in a list (a day card on the Week, the Day view): the name, then the start and end, "next
 * day" past midnight, and the facility when there is more than one. D-64: the whole row opens the shift, and its link
 * is named for a screen reader as "Kou Xiong, Mon, December 14, 7:00 AM to 3:00 PM".
 */
export function ShiftRow({ s, place, facility, lang, t }: { s: PortalShift; place: Place; facility?: string; lang: Lang; t: PortalWords }) {
  const when = shiftWhen(s, lang, t);
  return (
    <div className="row-link-host -mx-2 flex min-h-14 items-center gap-3 rounded-field px-2 py-2">
      <span className="flex min-w-0 flex-1 flex-col">
        <Link
          href={shiftHref(s, place)}
          aria-label={facility ? `${shiftName(s, lang, t)}, ${facility}` : shiftName(s, lang, t)}
          className="row-link font-semibold text-base-content no-underline"
        >
          {s.name}
        </Link>
        <span className="text-sm text-secondary">
          {when.from} – {when.to}
          {facility && ` · ${facility}`}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-4.5 shrink-0" />
    </div>
  );
}
