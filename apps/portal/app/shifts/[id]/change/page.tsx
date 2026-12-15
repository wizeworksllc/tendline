import type { Metadata } from "next";
import { READING, TopBar } from "@/components/top-bar";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
import { signedIn } from "@/lib/session";
import { ShiftForm } from "../../new/shift-form";
import { dayParam, shiftIn } from "../../roster";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.changeShiftTitle };
}

/** PORTAL-04: the Add a shift form, filled in from the shift, to change who, where and when. */
export default async function ChangeShiftPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const me = await signedIn();
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  const { roster, shift } = await shiftIn(id, dayParam(from));
  const { lang, t } = await words(me);
  return (
    <>
      <TopBar back={{ href: `/shifts/${shift.id}?from=${roster.from}`, label: t.back }} title={t.changeShiftTitle} className={READING} />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 pb-40 md:max-w-xl md:pb-12`}>
        <ShiftForm lang={lang} people={roster.people} facilities={roster.facilities} day={shift.start.day} shift={shift} />
      </main>
    </>
  );
}
