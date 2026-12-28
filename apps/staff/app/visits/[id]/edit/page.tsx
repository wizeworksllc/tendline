import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { visitFormWords } from "@tendline/i18n";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { canEditVisit } from "@/lib/service-logs";
import { readerNow } from "@/lib/zone";
import { getVisit, visitOptions } from "../../data";
import { EditVisit } from "../../edit-visit";

// The tab title stays generic: the individual's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  return { title: visitFormWords((await getWords()).lang).edit };
}

/** VISIT-37 (D-170): Edit visit, the same form as Add visit, until the visit starts, or until its log is submitted when its times were typed. Only those who schedule. */
export default async function EditVisitPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { lang }] = await Promise.all([params, rights(), getWords()]);
  if (!can.schedule) notFound();
  const visit = await getVisit(id);
  if (!visit || !canEditVisit(visit)) notFound();
  const [options, now] = await Promise.all([visitOptions(), readerNow()]);
  return (
    <PageModal back={`/visits/${visit.id}`} title={visitFormWords(lang).edit} size="wide" fill>
      <EditVisit options={options} visit={visit} now={now} canEditTemplate={can.settings} />
    </PageModal>
  );
}
