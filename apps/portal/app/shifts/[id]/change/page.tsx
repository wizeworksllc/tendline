import type { Metadata } from "next";
import { PageModal } from "@/components/page-modal";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { ShiftForm } from "../../new/shift-form";
import { placeOf, placeQuery } from "../../place";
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
  const record = `/shifts/${shift.id}?${placeQuery(from)}`;
  return (
    <PageModal back={record} lang={lang} size="short" title={t.changeShiftTitle} sub={t.changeShiftLede}>
      <ShiftForm lang={lang} people={roster.people} facilities={roster.facilities} day={shift.start.day} shift={shift} view={from.view} today={roster.today} />
    </PageModal>
  );
}
