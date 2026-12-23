import type { Metadata } from "next";
import { LanguageLink, READING, TopBar } from "@/components/top-bar";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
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
  // D-131, a record: the bar holds who works it (under the breadcrumb from 1024 px), then one line of when and
  // where, then its buttons: Change, and Remove behind More.
  return (
    <>
      <TopBar
        back={{ href: back, label: t.back }}
        crumbs={[{ label: t.shifts, href: back }, { label: shift.name }]}
        title={shift.name}
        titleId="shift-title"
        language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back={here} />}
        className={READING}
      />
      <main className={`${PAGE} ${READING}`}>
        <article aria-labelledby="shift-title" className="flex flex-col gap-4 md:gap-5">
          <p className="text-secondary">
            {[when.day, `${when.from} – ${when.to}`, place].filter(Boolean).join(" · ")}
          </p>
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
        </article>
      </main>
    </>
  );
}
