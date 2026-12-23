import type { Metadata } from "next";
import { RecordHeader, RecordPage } from "@/components/record-parts";
import { LanguageLink } from "@/components/top-bar";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { placeHref, placeOf, placeQuery } from "../place";
import { shiftIn } from "../roster";
import { shiftName, shiftWhen } from "../shift-text";
import { ShiftActions } from "./shift-actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.shiftTitle };
}

/**
 * PORTAL-04: one shift, opened from a roster view (`view`, and `on`, the day it starts), with Change, and Remove under More.
 * Back, and Remove, go to that view at that day.
 */
export default async function ShiftPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; on?: string; q?: string }> }) {
  const me = await signedIn();
  const [{ id }, q, today] = await Promise.all([params, searchParams, readerToday()]);
  const from = placeOf(q, today);
  const { roster, shift } = await shiftIn(id, from.on);
  const { lang, t } = await words(me);
  const when = shiftWhen(shift, lang, t);
  const place = roster.facilities.length > 1 ? roster.facilities.find((f) => f.id === shift.facilityId)?.name : undefined;
  const here = `/shifts/${shift.id}?${placeQuery(from)}`;
  const back = placeHref(from, roster.today);
  // D-131, a record, the same frame as the consultant app's: the bar or the breadcrumb, then the shift's header: who
  // works it, one line of when and where, and its buttons: Change, and Remove behind More.
  return (
    <RecordPage
      titleId="shift-title"
      crumbs={[{ label: t.shifts, href: back }, { label: shift.name }]}
      back={{ label: t.shifts, href: back }}
      language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back={here} />}
    >
      <RecordHeader
        titleId="shift-title"
        title={shift.name}
        facts={[when.day, `${when.from} – ${when.to}`, place].filter(Boolean).join(" · ")}
        actions={
          <ShiftActions
            lang={lang}
            shift={shift}
            named={shiftName(shift, lang, t)}
            back={back}
            people={roster.people}
            facilities={roster.facilities}
            view={from.view}
            today={roster.today}
          />
        }
      />
    </RecordPage>
  );
}
