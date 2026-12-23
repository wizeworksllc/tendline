import type { Metadata } from "next";
import { FormColumn } from "@/components/record-parts";
import { LanguageLink, READING, TopBar } from "@/components/top-bar";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { dayParam, placeHref, placeOf, placeQuery } from "../place";
import { rosterFor } from "../roster";
import { ShiftForm } from "./shift-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.addShiftTitle };
}

/**
 * PORTAL-04: the house manager adds one shift, on `day` to start with. Back, and the roster after adding, go to the
 * view it was opened from (`view`, `on`); after adding, at the new shift's day.
 */
export default async function NewShiftPage({ searchParams }: { searchParams: Promise<{ view?: string; on?: string; q?: string; day?: string }> }) {
  const me = await signedIn();
  const [q, today] = await Promise.all([searchParams, readerToday()]);
  const from = placeOf(q, today);
  const day = dayParam(q.day) ?? from.on;
  const roster = await rosterFor(day);
  const { lang, t } = await words(me);
  const homes = roster.facilities;
  const back = placeHref(from, roster.today);
  // D-131, a form page: the breadcrumb (from 1024 px), the task as the title and one line, one column, Cancel then Add shift.
  return (
    <>
      <TopBar
        back={{ href: back, label: t.back }}
        crumbs={[{ label: t.shifts, href: back }, { label: t.addShiftTitle }]}
        title={t.addShiftTitle}
        language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back={`/shifts/new?${placeQuery(from)}&day=${day}`} />}
        className={READING}
      />
      <main className={`${PAGE} ${READING}`}>
        <FormColumn>
          <p className="max-w-prose text-sm text-secondary md:text-base">{homes.length === 1 ? t.addShiftLede(homes[0]!.name) : t.addShiftLedeMany}</p>
          {roster.people.length === 0 ? (
            <p>{t.noPeople}</p>
          ) : (
            <ShiftForm lang={lang} people={roster.people} facilities={homes} day={day} view={from.view} today={roster.today} cancel={back} />
          )}
        </FormColumn>
      </main>
    </>
  );
}
