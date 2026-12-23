import { FIELD_INCIDENT_TABS } from "@tendline/contracts";
import { IncidentsScreen } from "@/components/incidents/incidents-screen";
import { pageOf } from "@/components/tasks/tasks-screen";
import { getWords } from "@/lib/lang";

export async function generateMetadata() {
  return { title: (await getWords()).t.incidents.title };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = (v: string | undefined) => (v && UUID.test(v) ? v : undefined);

/** QA-01 to QA-03 (D-100): the consultant's incidents, the open one or the report form beside them. */
export default async function IncidentsPage({ searchParams }: { searchParams: Promise<{ view?: string; open?: string; client?: string; report?: string; about?: string; page?: string }> }) {
  const q = await searchParams;
  const view = FIELD_INCIDENT_TABS.find((x) => x === q.view);
  const report = q.report === "new" ? "new" : id(q.report);
  return (
    <IncidentsScreen
      page={pageOf(q.page)}
      {...(view ? { view } : {})}
      {...(id(q.open) ? { open: id(q.open)! } : {})}
      {...(id(q.client) ? { client: id(q.client)! } : {})}
      {...(report ? { report } : {})}
      {...(id(q.about) ? { about: id(q.about)! } : {})}
    />
  );
}
