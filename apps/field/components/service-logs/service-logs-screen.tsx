import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_OWED_GROUPS, type MyServiceLogs, type ServiceLogAttention, type ServiceLogView, type UsageMonth } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { CircleCheck, ClipboardList } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexList } from "@/components/index-parts";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { signedIn } from "@/lib/session";
import { AddLogLink } from "./add-log-link";
import { LogNotices, LogsFoot, LogsTop, UsageView } from "./usage";
import { LogsTable } from "./logs-table";

/**
 * D-154: one search bar is the only place to filter, and it changes the month's numbers (VISIT-31) and the list. What
 * the person still owes is in the pill over the page. The page starts on this month; All months has every log.
 *
 * VISIT-19 (D-99, D-128, D-148): Service logs, the person's own visits by where
 * each one's service log stands. It starts on All, with what is owed on top;
 * the status and the service narrow it. The index page standard (D-131), the
 * same list as the office's. Individuals show by first name and initial.
 */
export async function ServiceLogsScreen({ view, page, size, sort, service, client, who, usage: showUsage, month }: { view: ServiceLogView; page: number; size: number; /** As the address says it; the API reads it (D-155). */ sort: string | undefined; service: string | undefined; client: string | undefined; /** Consultants' or supervisors' work only (D-156). */ who: string | undefined; usage: boolean; /** "all", or a month; this one when it is not given. */ month: string | undefined }) {
  // The month's numbers say which month it is on the reader's clock, so they come first.
  const usage = await read<UsageMonth>(`/me/usage${month && month !== "all" ? `?${new URLSearchParams({ month })}` : ""}`);
  const q = new URLSearchParams({ view, page: String(page), size: String(size), ...(sort ? { sort } : {}), ...(month === "all" ? {} : { month: usage.month }), ...(service ? { service } : {}), ...(client ? { client } : {}), ...(who ? { who } : {}) });
  const [list, attention, me, { t, f, lang }] = await Promise.all([read<MyServiceLogs>(`/me/service-logs?${q}`), read<ServiceLogAttention>("/me/service-logs/attention"), signedIn(), getWords()]);
  const l = listPageWords(lang).logs;
  const w = t.serviceLogs;
  const owed = SERVICE_LOG_OWED_GROUPS.filter((g) => list.owed[g] > 0).map((g) => w.owed[g](list.owed[g])).join(", ");
  return (
    <>
      <AppBar title={w.title} sync />
      <main className={`${PAGE} flex flex-1 flex-col gap-page pb-28 lg:pb-12`}>
        {/* VISIT-30: Add service log is for a visit nobody checked into. */}
        <PageLede actions={<AddLogLink label={w.add} />}>{`${w.own} ${owed || w.allSubmitted}.`}</PageLede>
        <LogsTop usage={usage} list={list} attention={attention} />
        {showUsage ? (
          <UsageView usage={usage} />
        ) : (
          <IndexList>
            {list.items.length ? (
              <>
                <LogsTable list={list} />
                <LogsFoot page={list.page} total={list.total} />
              </>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState icon={view === "todo" ? <CircleCheck aria-hidden /> : <ClipboardList aria-hidden />} title={month === "all" ? w.none[view] : l.noneIn(f.month(usage.month))} description={month === "all" ? w.noneText[view] : l.noneInText} />
                </CardBody>
              </Card>
            )}
          </IndexList>
        )}
        <LogNotices attention={attention} person={me.id} />
      </main>
    </>
  );
}
