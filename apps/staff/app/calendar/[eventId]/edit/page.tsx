import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { getCalendar, monthHref } from "../../data";
import { EventForm } from "../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.calendar.editTitle };
}

/** CONTENT-09 (D-131, form pages): change an event. The address holds its ID and the month it is in, nothing more. */
export default async function ChangeEventPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ month?: string }> }) {
  const [{ eventId }, { month }, { lang, t }] = await Promise.all([params, searchParams, getWords()]);
  const cal = await getCalendar(month);
  const event = cal.events.find((e) => e.id === eventId);
  if (!cal.canEdit || !event) notFound();
  const w = t.calendar;
  const back = monthHref(cal);
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.title, href: back }, { label: lang === "es" && event.titleEs ? event.titleEs : event.title }, { label: w.editTitle }]} />
      <PageHeader title={w.editTitle} description={w.editLede} />
      <EventForm event={event} back={back} />
    </div>
  );
}
