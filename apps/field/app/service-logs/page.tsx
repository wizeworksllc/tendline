import { CLIENT_SERVICES, SERVICE_LOG_VIEWS } from "@tendline/contracts";
import { redirect } from "next/navigation";
import { ServiceLogsScreen } from "@/components/service-logs/service-logs-screen";
import { getWords } from "@/lib/lang";
import { openLogHref } from "@/lib/service-logs";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.title };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** VISIT-19 (D-128, D-148): the person's own service logs. A log opens in a side panel beside the list (D-152). */
export default async function ServiceLogsPage({ searchParams }: { searchParams: Promise<{ view?: string; service?: string; page?: string; open?: string; show?: string; month?: string }> }) {
  const asked = await searchParams;
  // Links from before each log had its own address.
  if (asked.open && UUID.test(asked.open)) redirect(openLogHref(asked.open));
  const view = SERVICE_LOG_VIEWS.find((x) => x === asked.view) ?? "all";
  const service = CLIENT_SERVICES.find((x) => x === asked.service);
  const page = Math.max(1, Number.parseInt(asked.page ?? "1", 10) || 1);
  return <ServiceLogsScreen view={view} page={page} service={service} usage={asked.show === "usage"} month={asked.month} />;
}
