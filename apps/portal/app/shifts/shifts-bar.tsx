import Link from "next/link";
import { Button } from "@wizeworks/silicaui-react";
import { PORTAL_SHIFT_VIEWS, type PortalRoster, type PortalShiftView } from "@tendline/contracts";
import type { Lang, PortalWords } from "@tendline/i18n";
import { ChevronLeft, ChevronRight, Plus } from "@tendline/ui/icons";
import { ViewSwitch } from "@tendline/ui/view-switch";
import { holdsToday, placeHref, stepOf, type Place } from "./place";
import { ShiftDialog } from "./shift-dialog";

/**
 * PORTAL-04: the row above every roster view, as the staff Visits bar. The arrows step by the view's unit (a month,
 * a week or a day), "Today" comes back when the view has moved off it, and the switch keeps the day when the view
 * changes. From 48rem of bar it is one row: the period at the left, the switch and "Add shift" at the right. Under
 * that the switch and "Add shift" take the top row, and on a phone each takes the full width, then the period.
 * "Add shift" opens the form in a dialog over the roster (D-105).
 */
export function ShiftsBar({ place, roster, period, lang, t }: { place: Place; roster: PortalRoster; period: string; lang: Lang; t: PortalWords }) {
  const today = roster.today;
  const homes = roster.facilities;
  const { view, on } = place;
  const at = (v: PortalShiftView, day: string) => placeHref({ view: v, on: day, q: v === view ? place.q : undefined }, today);
  // A new shift starts on the day shown when it is today or later, else on today.
  const day = on < today ? today : on;
  return (
    <div className="@container">
      <div className="flex flex-wrap items-center gap-3">
        <div className="order-2 flex min-w-0 basis-full flex-wrap items-center gap-2.5 @3xl:order-1 @3xl:basis-auto @3xl:flex-1">
          <div className="flex items-center gap-1">
            <Link href={at(view, stepOf(view, on, -1))} className="btn btn-ghost btn-square" aria-label={t.shiftEarlier[view]}>
              <ChevronLeft aria-hidden />
            </Link>
            <Link href={at(view, stepOf(view, on, 1))} className="btn btn-ghost btn-square" aria-label={t.shiftLater[view]}>
              <ChevronRight aria-hidden />
            </Link>
          </div>
          <span className="font-semibold">{period}</span>
          {!holdsToday(view, on, today) && (
            <Link href={at(view, today)} className="btn">
              {t.today}
            </Link>
          )}
        </div>
        <div className="order-1 flex items-center gap-3 max-sm:w-full max-sm:flex-col max-sm:items-stretch sm:ms-auto @3xl:order-2">
          <ViewSwitch
            label={t.shiftViewLabel}
            current={view}
            link={Link}
            views={PORTAL_SHIFT_VIEWS.map((v) => ({ key: v, text: t.shiftView[v], href: at(v, on) }))}
          />
          <ShiftDialog
            lang={lang}
            title={t.addShiftTitle}
            lede={homes.length === 1 ? t.addShiftLede(homes[0]!.name) : t.addShiftLedeMany}
            people={roster.people}
            facilities={homes}
            day={day}
            view={view}
            today={today}
            trigger={
              <Button color="primary" className="max-sm:w-full">
                <Plus aria-hidden className="size-5" />
                {t.addShift}
              </Button>
            }
          />
        </div>
      </div>
    </div>
  );
}
