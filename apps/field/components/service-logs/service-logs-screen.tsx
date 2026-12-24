import Link from "next/link";
import { Button, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_OWED_GROUPS, SERVICE_LOG_PAGE, SERVICE_LOG_VIEWS, type MyServiceLogs, type ServiceLogView } from "@tendline/contracts";
import { ClipboardList, Plus } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { DoneBar } from "@/components/done-bar";
import { IndexFilters } from "@/components/index-filters";
import { Pager } from "@/components/pager";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { nextOwed, serviceLogsHref } from "@/lib/service-logs";
import { read } from "@/lib/read";
import { LogList } from "./log-list";
import { LogPanel, openLog } from "./log-panel";
import { IndexList } from "@/components/index-parts";

/**
 * VISIT-19 (D-99, D-128): Service logs, the person's own visits by where each
 * one's service log stands. To do holds every visit still to submit, sent back
 * first; In review and Approved the submitted ones; All every one, however old, a page at a time (D-139). From 1280 px the open visit
 * is beside the list: the one asked for (`open`), or the first. Under 1280 px
 * the list and the visit are two screens.
 * D-131, the index page standard: what is owed, then the filters (Status first, kept as `?view=`; Approved and All
 * add the individual, beside it from 1280 px and in the Filters panel under that), the list. A list, not a
 * table: the open visit sits beside it. Individuals show by first name and initial, never in the address.
 */
export async function ServiceLogsScreen({ view, page, open: asked, client }: { view: ServiceLogView; page: number; open?: string; client?: string }) {
  const q = new URLSearchParams({ view, page: String(page), ...(client ? { client } : {}) });
  const [list, words] = await Promise.all([read<MyServiceLogs>(`/me/service-logs?${q}`), getWords()]);
  const w = words.t.serviceLogs;
  const alone = asked !== undefined;
  const id = asked ?? list.items[0]?.visit.id ?? null;
  const opened = id ? await openLog(id) : null;
  const back = serviceLogsHref(view, { client: list.client, page: list.page });
  // Under 1280 px a visit's own screen leaves the list out.
  const listOnly = alone ? "max-xl:hidden" : "";
  const c = list.counts;
  const owed = SERVICE_LOG_OWED_GROUPS.filter((g) => c[g] > 0).map((g) => w.owed[g](c[g])).join(", ");
  // Only what the person owes is counted: four tabs' worth of numbers did not fit a phone (D-99).
  const count: Partial<Record<ServiceLogView, number>> = { todo: c.sent_back + c.late + c.to_submit };
  // Approved and All narrow to one individual once there are two to choose from.
  const byClient = (view === "approved" || view === "all") && (list.clients.length > 1 || list.client !== null);
  return (
    <>
      <AppBar
        {...(alone ? { start: <span className="xl:hidden"><BackLink href={back} label={w.backToLogs} /></span> } : {})}
        title={
          alone ? (
            <>
              <span className="xl:hidden">{w.one}</span>
              <span className="max-xl:hidden">{w.title}</span>
            </>
          ) : (
            w.title
          )
        }
        sync
      />
      <main className={`${PAGE} flex flex-1 flex-col gap-page lg:pb-12 ${alone ? "pb-36" : "pb-28"}`}>
        <div className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${listOnly}`}>
          <p className="text-secondary">{owed || w.allSubmitted}</p>
          {/* VISIT-30: a log for a visit nobody checked into. */}
          <Button render={<Link href="/service-logs/new" />} color="primary" size="lg" className="max-sm:w-full sm:shrink-0">
            <Plus aria-hidden />
            {w.add}
          </Button>
        </div>
        <div className={`contents ${listOnly}`}>
          <DoneBar label={w.open} />
        </div>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(22rem,1fr)_minmax(0,1.6fr)]">
          <div className={`flex min-w-0 flex-col gap-4 ${listOnly}`}>
            {/* D-143: the filters are the top of the list's card, as on Tasks. */}
            <IndexList
              toolbar={
                <IndexFilters
                    path="/service-logs"
                    title={w.filtersTitle}
                    filters={[
                      // A change of status or individual closes the open visit, as the tabs did.
                      { key: "view", label: w.views, place: "row", start: "todo", resets: ["client", "open"], options: SERVICE_LOG_VIEWS.map((x) => ({ value: x, label: w.view[x], ...(count[x] === undefined ? {} : { count: count[x] }) })) },
                      ...(byClient
                        ? [{ key: "client", label: w.individual, place: "wide" as const, resets: ["open"], options: [{ value: "", label: w.everyone }, ...list.clients.map((x) => ({ value: x.id, label: clientName(x) }))] }]
                        : []),
                    ]}
                  />
              }
            >
              <LogList list={list} shown={opened ? id : null} words={words} />
              {view === "all" && <Pager page={list.page} pageSize={SERVICE_LOG_PAGE} total={list.total} drops={["open"]} />}
            </IndexList>
          </div>
          {opened ? (
            <section aria-label={w.one} className={`min-w-0 ${alone ? "" : "max-xl:hidden"}`}>
              <LogPanel
                page={opened.page}
                mine={opened.mine}
                row={list.items.find((n) => n.visit.id === id) ?? null}
                reviewer={list.reviewer}
                next={id ? nextOwed(list.items, id) : null}
                today={list.today}
                words={words}
              />
            </section>
          ) : (
            alone && (
              <Card>
                <CardBody>
                  <EmptyState icon={<ClipboardList aria-hidden />} title={w.notFound} description={w.notFoundText} />
                </CardBody>
              </Card>
            )
          )}
        </div>
      </main>
    </>
  );
}
