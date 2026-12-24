import { CLIENT_SERVICES, SERVICE_LOG_VIEWS } from "@tendline/contracts";
import { AddLog } from "@/components/service-logs/add-log";
import { OpenLog } from "@/components/service-logs/open-log";
import { ServiceLogsScreen } from "@/components/service-logs/service-logs-screen";
import { getWords } from "@/lib/lang";
import { serviceLogsHref } from "@/lib/service-logs";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.title };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** VISIT-19 (D-128, D-148): the person's own service logs. `?open=` and `?add=` hold a log or the add form opened by its own address, over the list; ids only. */
export default async function ServiceLogsPage({ searchParams }: { searchParams: Promise<{ view?: string; service?: string; page?: string; open?: string; add?: string }> }) {
  const asked = await searchParams;
  const view = SERVICE_LOG_VIEWS.find((x) => x === asked.view) ?? "all";
  const service = CLIENT_SERVICES.find((x) => x === asked.service);
  const page = Math.max(1, Number.parseInt(asked.page ?? "1", 10) || 1);
  const back = serviceLogsHref(view, { service, page });
  return (
    <>
      <ServiceLogsScreen view={view} page={page} service={service} />
      {asked.open && UUID.test(asked.open) ? <OpenLog id={asked.open} back={back} /> : asked.add !== undefined && <AddLog asked={Object.fromEntries(new URLSearchParams(asked.add))} back={back} />}
    </>
  );
}
