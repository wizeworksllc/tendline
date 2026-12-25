import type { IncidentOptions } from "@tendline/contracts";
import { ReportForm } from "@/components/incidents/report-form";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.incidents.reportTitle };
}

/** QA-01, D-152: report an incident, in a modal over any page. `client`: who the report is about, an id only. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const [options, { t }, { client }] = await Promise.all([read<IncidentOptions>("/incidents/options"), getWords(), searchParams]);
  return (
    <PageModal back="/incidents" title={t.incidents.reportTitle} sub={t.incidents.seeIt(options.supervisor?.name ?? null)}>
      <ReportForm options={options} was={null} about={client ?? null} />
    </PageModal>
  );
}
