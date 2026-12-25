import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { getIncident, incidentOptions } from "../../data";
import { IncidentForm } from "../../incident-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.quality.incidents.editTitle };
}

/** QA-01 (D-131, form pages): the reporter changes a report until it is reviewed. */
export default async function ChangeIncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [incident, options, { t }] = await Promise.all([getIncident(id), incidentOptions(), getWords()]);
  if (!incident || !incident.can.edit) notFound();
  const w = t.quality.incidents;
  const back = `/incidents/${incident.id}`;
  return (
    <PageModal back={back} title={w.editTitle} sub={w.editText}>
      <IncidentForm incident={incident} options={options} now={options.now} back={back} />
    </PageModal>
  );
}
