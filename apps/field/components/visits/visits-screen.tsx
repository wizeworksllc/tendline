import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { ClientService, MyVisits, MyVisitView, ServiceLogAttention, UsageMonth } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { CalendarRange, CircleCheck } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { LogNotices, UsageView, VisitsFoot, VisitsTop } from "@/components/service-logs/usage";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { AddVisitLink } from "./add-visit-link";
import { LookButtons } from "./look-buttons";
import { VisitsTable } from "./visits-table";

export interface VisitsAsked {
  view: MyVisitView;
  page: number;
  size: number;
  /** As the address says it; the API reads it (D-155). */
  sort: string | undefined;
  service: ClientService | undefined;
  client: string | undefined;
  /** Consultants' or supervisors' work only (D-156). */
  who: string | undefined;
  usage: boolean;
  /** "all", or a month; the month now when left out. */
  month: string | undefined;
}

/**
 * D-169, VISIT-19, VISIT-31: Visits as a list: the person's own visits, each with its service log, from booked to
 * approved. One search bar is the only place to filter (D-154), and it changes the month's numbers and the list; what
 * the person still owes is in the pill over the page. It starts on this month. Individuals show by first name and initial.
 */
export async function VisitsScreen({ view, page, size, sort, service, client, who, usage: showUsage, month }: VisitsAsked) {
  // The month's numbers say which month it is on the reader's clock, so they come first.
  const usage = await read<UsageMonth>(`/me/usage${month && month !== "all" ? `?${new URLSearchParams({ month })}` : ""}`);
  const q = new URLSearchParams({ view, page: String(page), size: String(size), ...(sort ? { sort } : {}), ...(month === "all" ? {} : { month: usage.month }), ...(service ? { service } : {}), ...(client ? { client } : {}), ...(who ? { who } : {}) });
  const [list, attention, { t, terms, f, lang }] = await Promise.all([read<MyVisits>(`/me/visits?${q}`), read<ServiceLogAttention>("/me/service-logs/attention"), getWords()]);
  const l = listPageWords(lang).logs;
  const w = t.schedule;
  const day = usage.month === usage.today.slice(0, 7) ? usage.today : `${usage.month}-01`;
  return (
    <>
      <AppBar title={w.title} sync />
      <main className={`${PAGE} flex flex-1 flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede actions={<AddVisitLink />}>{w.lede}</PageLede>
        <VisitsTop usage={usage} list={list} attention={attention}>
          <LookButtons current="list" day={day} today={usage.today} view={view === "all" ? undefined : view} service={service} client={client} />
        </VisitsTop>
        {showUsage ? (
          <UsageView usage={usage} />
        ) : (
          <IndexList>
            {list.items.length ? (
              <>
                <VisitsTable list={list} />
                <VisitsFoot page={list.page} total={list.total} />
              </>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState
                    icon={view === "todo" ? <CircleCheck aria-hidden /> : <CalendarRange aria-hidden />}
                    title={month === "all" ? t.serviceLogs.nothing : l.noneIn(f.month(usage.month))}
                    description={month === "all" ? terms.visitPageViewEmpty[view] : l.noneInText}
                  />
                </CardBody>
              </Card>
            )}
          </IndexList>
        )}
        <LogNotices attention={attention} />
      </main>
    </>
  );
}
