import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { getCalendar, monthHref } from "../data";
import { EventForm } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.calendar.addTitle };
}

/** CONTENT-09 (D-131, form pages): add an event. Owner and Operations. The day starts on today, or on the first of the month on screen. */
export default async function AddEventPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [{ month }, { t }] = await Promise.all([searchParams, getWords()]);
  const cal = await getCalendar(month);
  if (!cal.canEdit) notFound();
  const w = t.calendar;
  const back = monthHref(cal);
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.title, href: back }, { label: w.addTitle }]} />
      <PageHeader title={w.addTitle} description={w.addLede} />
      <EventForm day={cal.month === cal.today.slice(0, 7) ? cal.today : `${cal.month}-01`} back={back} />
    </div>
  );
}
