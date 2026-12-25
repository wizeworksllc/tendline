import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_OWED_GROUPS, SERVICE_LOG_PAGE, type MyServiceLogs, type ServiceLogView, type UsageMonth } from "@tendline/contracts";
import { CircleCheck, ClipboardList } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexList } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { AddLogLink } from "./add-log-link";
import { MonthUsage, UsageView } from "./usage";
import { LogFilters, LogSearch, LogsTable } from "./logs-table";

/**
 * VISIT-31 (D-153): the month's usage of the person's individuals is on top, and View changes the list from the logs to it.
 *
 * VISIT-19 (D-99, D-128, D-148): Service logs, the person's own visits by where
 * each one's service log stands. It starts on All, with what is owed on top;
 * the status and the service narrow it. The index page standard (D-131), the
 * same list as the office's. Individuals show by first name and initial.
 */
export async function ServiceLogsScreen({ view, page, service, usage: showUsage, month }: { view: ServiceLogView; page: number; service: string | undefined; usage: boolean; month: string | undefined }) {
  const q = new URLSearchParams({ view, page: String(page), ...(service ? { service } : {}) });
  const [list, usage, { t }] = await Promise.all([read<MyServiceLogs>(`/me/service-logs?${q}`), read<UsageMonth>(`/me/usage${month ? `?${new URLSearchParams({ month })}` : ""}`), getWords()]);
  const w = t.serviceLogs;
  const owed = SERVICE_LOG_OWED_GROUPS.filter((g) => list.owed[g] > 0).map((g) => w.owed[g](list.owed[g])).join(", ");
  return (
    <>
      <AppBar title={w.title} sync />
      <main className={`${PAGE} flex flex-1 flex-col gap-page pb-28 lg:pb-12`}>
        {/* VISIT-30: Add service log is for a visit nobody checked into. */}
        <PageLede actions={<AddLogLink label={w.add} />}>{`${w.own} ${owed || w.allSubmitted}.`}</PageLede>
        <MonthUsage usage={usage} />
        {showUsage ? <UsageView usage={usage} /> : <LogSearch>
          <IndexList toolbar={<LogFilters counts={list.counts} />}>
            {list.items.length ? (
              <>
                <LogsTable list={list} service={service} />
                {view === "all" && <Pager page={list.page} pageSize={SERVICE_LOG_PAGE} total={list.total} always />}
              </>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState icon={view === "todo" ? <CircleCheck aria-hidden /> : <ClipboardList aria-hidden />} title={w.none[view]} description={w.noneText[view]} />
                </CardBody>
              </Card>
            )}
          </IndexList>
        </LogSearch>}
      </main>
    </>
  );
}
