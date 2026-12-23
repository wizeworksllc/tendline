import type { Metadata } from "next";
import { FormColumn } from "@/components/record-parts";
import { LanguageLink, READING, TopBar } from "@/components/top-bar";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { ShiftForm } from "../../new/shift-form";
import { placeHref, placeOf, placeQuery } from "../../place";
import { shiftIn } from "../../roster";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.changeShiftTitle };
}

/** PORTAL-04: the Add a shift form, filled in from the shift, to change who, where and when. Saved, it goes back to the view it came from. */
export default async function ChangeShiftPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; on?: string; q?: string }> }) {
  const me = await signedIn();
  const [{ id }, q, today] = await Promise.all([params, searchParams, readerToday()]);
  const from = placeOf(q, today);
  const { roster, shift } = await shiftIn(id, from.on);
  const { lang, t } = await words(me);
  const query = placeQuery(from);
  const record = `/shifts/${shift.id}?${query}`;
  // D-131, a form page: the breadcrumb (from 1024 px), the task as the title and one line, one column, Cancel then Save.
  return (
    <>
      <TopBar
        back={{ href: record, label: t.back }}
        crumbs={[{ label: t.shifts, href: placeHref(from, roster.today) }, { label: shift.name, href: record }, { label: t.changeShiftTitle }]}
        title={t.changeShiftTitle}
        language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back={`/shifts/${shift.id}/change?${query}`} />}
        className={READING}
      />
      <main className={`${PAGE} ${READING}`}>
        <FormColumn>
          <p className="max-w-prose text-sm text-secondary md:text-base">{t.changeShiftLede}</p>
          <ShiftForm lang={lang} people={roster.people} facilities={roster.facilities} day={shift.start.day} shift={shift} view={from.view} today={roster.today} cancel={record} />
        </FormColumn>
      </main>
    </>
  );
}
