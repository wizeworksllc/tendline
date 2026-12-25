import type { Metadata } from "next";
import { PageModal } from "@/components/page-modal";
import { getClient } from "@/app/individuals/data";
import { getWords } from "@/lib/lang";
import { incidentOptions } from "../data";
import { IncidentForm } from "../incident-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.quality.incidents.reportTitle };
}

/**
 * QA-01 (D-131, form pages): report an incident. From an individual's Incidents tab the address holds only
 * their ID (`?client=`), never a name: the form starts on them and Cancel goes back to the tab.
 */
export default async function ReportIncidentPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { client: asked } = await searchParams;
  const [options, { t }] = await Promise.all([incidentOptions(), getWords()]);
  const w = t.quality.incidents;
  const clientId = asked && options.clients.some((c) => c.id === asked) ? asked : undefined;
  const client = clientId ? await getClient(clientId) : null;
  const back = client ? `/individuals/${client.id}/incidents` : "/incidents";
  return (
    <PageModal back={back} title={w.reportTitle} sub={w.reportText}>
      <IncidentForm options={options} now={options.now} clientId={client?.id} back={back} />
    </PageModal>
  );
}
