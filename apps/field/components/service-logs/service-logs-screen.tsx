import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_OWED_GROUPS, SERVICE_LOG_PAGE, type MyServiceLogs, type ServiceLogView } from "@tendline/contracts";
import { CircleCheck, ClipboardList } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { IndexList } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { AddLogLink } from "./add-log-link";
import { LogFilters, LogSearch, LogsTable } from "./logs-table";

/**
 * VISIT-19 (D-99, D-128, D-148): Service logs, the person's own visits by where
 * each one's service log stands. It starts on All, with what is owed on top;
 * the status and the service narrow it. The index page standard (D-131), the
 * same list as the office's. Individuals show by first name and initial.
 */
export async function ServiceLogsScreen({ view, page, service }: { view: ServiceLogView; page: number; service: string | undefined }) {
  const q = new URLSearchParams({ view, page: String(page), ...(service ? { service } : {}) });
  const [list, { t }] = await Promise.all([read<MyServiceLogs>(`/me/service-logs?${q}`), getWords()]);
  const w = t.serviceLogs;
  const owed = SERVICE_LOG_OWED_GROUPS.filter((g) => list.owed[g] > 0).map((g) => w.owed[g](list.owed[g])).join(", ");
  return (
    <>
      <AppBar title={w.title} sync />
      <main className={`${PAGE} flex flex-1 flex-col gap-page pb-28 lg:pb-12`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-secondary">{`${w.own} ${owed || w.allSubmitted}.`}</p>
          {/* VISIT-30: a log for a visit nobody checked into. */}
          <AddLogLink label={w.add} className="max-sm:w-full sm:shrink-0" />
        </div>
        <LogSearch>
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
        </LogSearch>
      </main>
    </>
  );
}
