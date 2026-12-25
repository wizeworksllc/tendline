import type { Metadata } from "next";
import { FormModalBody } from "@tendline/ui/form-modal";
import { PageModal } from "@/components/page-modal";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { dayParam, placeHref, placeOf } from "../place";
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
  return (
    <PageModal back={back} lang={lang} size="short" title={t.addShiftTitle} sub={homes.length === 1 ? t.addShiftLede(homes[0]!.name) : t.addShiftLedeMany}>
      {roster.people.length === 0 ? (
        <FormModalBody>
          <p>{t.noPeople}</p>
        </FormModalBody>
      ) : (
        <ShiftForm lang={lang} people={roster.people} facilities={homes} day={day} view={from.view} today={roster.today} />
      )}
    </PageModal>
  );
}
