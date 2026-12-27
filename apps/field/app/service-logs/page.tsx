import { CLIENT_SERVICES, listSize, SERVICE_LOG_VIEWS, USAGE_WHO } from "@tendline/contracts";
import { redirect } from "next/navigation";
import { ServiceLogsScreen } from "@/components/service-logs/service-logs-screen";
import { getWords } from "@/lib/lang";
import { openLogHref } from "@/lib/service-logs";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.title };
}

const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** VISIT-19 (D-128, D-148): the person's own service logs. A log opens in a side panel beside the list (D-152). */
export default async function ServiceLogsPage({ searchParams }: { searchParams: Promise<{ view?: string; service?: string; page?: string; open?: string; client?: string; who?: string; show?: string; month?: string; sort?: string; size?: string }> }) {
  const asked = await searchParams;
  // Links from before each log had its own address.
  if (asked.open && UUID.test(asked.open)) redirect(openLogHref(asked.open));
  const view = SERVICE_LOG_VIEWS.find((x) => x === asked.view) ?? "all";
  const service = CLIENT_SERVICES.find((x) => x === asked.service);
  const page = Math.max(1, Number.parseInt(asked.page ?? "1", 10) || 1);
  const client = asked.client && UUID.test(asked.client) ? asked.client : undefined;
  const who = USAGE_WHO.find((x) => x === asked.who);
  const month = asked.month === "all" || (asked.month && MONTH.test(asked.month)) ? asked.month : undefined;
  return <ServiceLogsScreen view={view} page={page} size={listSize(asked.size)} sort={asked.sort} service={service} client={client} who={who} usage={asked.show === "usage"} month={month} />;
}
