import type { Metadata } from "next";
import { READING, TopBar } from "@/components/top-bar";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
import { signedIn } from "@/lib/session";
import { dayParam, rosterFor } from "../roster";
import { ShiftForm } from "./shift-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.addShiftTitle };
}

/** PORTAL-04: the house manager adds one shift. Back goes to the week they came from. */
export default async function NewShiftPage({ searchParams }: { searchParams: Promise<{ day?: string; from?: string }> }) {
  const me = await signedIn();
  const q = await searchParams;
  const roster = await rosterFor(dayParam(q.from));
  const { lang, t } = await words(me);
  return (
    <>
      <TopBar back={{ href: `/shifts?from=${roster.from}`, label: t.back }} title={t.addShiftTitle} className={READING} />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 pb-40 md:max-w-xl md:pb-12`}>
        {roster.people.length === 0 ? (
          <p>{t.noPeople}</p>
        ) : (
          <ShiftForm lang={lang} people={roster.people} facilities={roster.facilities} day={dayParam(q.day) ?? roster.today} />
        )}
      </main>
    </>
  );
}
