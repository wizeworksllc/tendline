import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { PortalRoster } from "@tendline/contracts";
import { READING, TopBar } from "@/components/top-bar";
import { api } from "@/lib/api";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
import { signedIn } from "@/lib/session";
import { ShiftForm } from "./shift-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.addShift };
}

/** PORTAL-04: the house manager adds one shift. */
export default async function NewShiftPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const me = await signedIn();
  const res = await api("/portal/shifts");
  if (res.status === 403 || res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /portal/shifts failed with ${res.status}`);
  const roster = (await res.json()) as PortalRoster;
  const { day } = await searchParams;
  const { lang, t } = await words(me);
  return (
    <>
      <TopBar back={{ href: "/shifts", label: t.back }} title={t.addShift} className={READING} />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 pb-40 md:max-w-xl md:pb-12`}>
        {roster.people.length === 0 ? (
          <p>{t.noPeople}</p>
        ) : (
          <ShiftForm lang={lang} people={roster.people} facilities={roster.facilities} day={day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : roster.today} />
        )}
      </main>
    </>
  );
}
