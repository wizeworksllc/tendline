import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getVisit, visitOptions } from "../../data";
import { MoveVisitForm } from "../../dialogs";

// The tab title stays generic: the individual's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.dialogs.moveTitle };
}

/** VISIT-01 (D-131, form pages): move a visit that has not started. Only those who schedule. */
export default async function MoveVisitPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t, f }] = await Promise.all([params, rights(), getWords()]);
  if (!can.schedule) notFound();
  const visit = await getVisit(id);
  if (!visit || visit.status !== "scheduled") notFound();
  const options = await visitOptions();
  const w = t.visits.dialogs;
  const a = visit.authorization;
  const day = visit.scheduledStart.day;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs
        items={[
          { label: t.visits.visits.title, href: `/visits?day=${day}` },
          { label: `${f.dateShort(day)}, ${f.clock(visit.scheduledStart.time)}`, href: `/visits/${visit.id}` },
          { label: w.moveTitle },
        ]}
      />
      <PageHeader title={w.moveTitle} description={w.moveText(a.number, f.dateShort(a.startDate), f.dateShort(a.endDate))} />
      <MoveVisitForm visit={visit} staff={options.staff} facilities={options.facilities} zone={options.timesZone} />
    </div>
  );
}
