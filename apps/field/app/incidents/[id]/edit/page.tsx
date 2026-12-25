import { notFound } from "next/navigation";
import type { IncidentOptions } from "@tendline/contracts";
import { openIncident } from "@/components/incidents/incidents-screen";
import { ReportForm } from "@/components/incidents/report-form";
import { PageModal } from "@/components/page-modal";
import { incidentsHref } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.incidents.changeTitle };
}

/** QA-01, D-152: change a report until it is reviewed, in a modal over the incident. */
export default async function ChangeReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [options, was, { t }] = await Promise.all([read<IncidentOptions>("/incidents/options"), openIncident(id), getWords()]);
  if (!was?.can.edit || !was.mine) notFound();
  return (
    <PageModal back={incidentsHref("waiting", { open: id })} title={t.incidents.changeTitle} sub={t.incidents.seeIt(options.supervisor?.name ?? null)}>
      <ReportForm options={options} was={was} about={null} />
    </PageModal>
  );
}
