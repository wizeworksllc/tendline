import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { kindName } from "@/lib/incidents";
import { getIncident, incidentOptions } from "../../data";
import { IncidentForm } from "../../incident-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.quality.incidents.editTitle };
}

/** QA-01 (D-131, form pages): the reporter changes a report until it is reviewed. */
export default async function ChangeIncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [incident, options, { lang, t, terms }] = await Promise.all([getIncident(id), incidentOptions(), getWords()]);
  if (!incident || !incident.can.edit) notFound();
  const w = t.quality.incidents;
  const back = `/incidents/${incident.id}`;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.title, href: "/incidents" }, { label: kindName(incident.kind, lang, terms), href: back }, { label: w.editTitle }]} />
      <PageHeader title={w.editTitle} description={w.editText} />
      <IncidentForm incident={incident} options={options} now={options.now} back={back} />
    </div>
  );
}
