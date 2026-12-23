import { SERVICE_LOG_VIEWS } from "@tendline/contracts";
import { ServiceLogsScreen } from "@/components/service-logs/service-logs-screen";
import { getWords } from "@/lib/lang";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.title };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** VISIT-19 (D-99, D-128): the person's own service logs: to do, in review, approved and all, with the open one beside them. */
export default async function ServiceLogsPage({ searchParams }: { searchParams: Promise<{ view?: string; open?: string; client?: string; page?: string }> }) {
  const asked = await searchParams;
  return (
    <ServiceLogsScreen
      view={SERVICE_LOG_VIEWS.find((x) => x === asked.view) ?? "todo"}
      page={Math.max(1, Number.parseInt(asked.page ?? "1", 10) || 1)}
      {...(asked.open && UUID.test(asked.open) ? { open: asked.open } : {})}
      {...(asked.client && UUID.test(asked.client) ? { client: asked.client } : {})}
    />
  );
}
