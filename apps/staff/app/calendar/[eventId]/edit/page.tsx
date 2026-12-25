import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { getCalendar, monthHref } from "../../data";
import { EventForm } from "../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.calendar.editTitle };
}

/** CONTENT-09 (D-131, form pages): change an event. The address holds its ID and the month it is in, nothing more. */
export default async function ChangeEventPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ month?: string }> }) {
  const [{ eventId }, { month }, { t }] = await Promise.all([params, searchParams, getWords()]);
  const cal = await getCalendar(month);
  const event = cal.events.find((e) => e.id === eventId);
  if (!cal.canEdit || !event) notFound();
  const w = t.calendar;
  const back = monthHref(cal);
  return (
    <PageModal back={back} title={w.editTitle} sub={w.editLede}>
      <EventForm event={event} back={back} />
    </PageModal>
  );
}
