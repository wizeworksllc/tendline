import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { FIELD_INCIDENT_TABS, INCIDENT_PAGE_SIZE, type FieldIncidentTab, type Incident, type IncidentList as List_, type IncidentOptions } from "@tendline/contracts";
import { Plus, ShieldAlert } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { DoneBar } from "@/components/done-bar";
import { IndexFilters } from "@/components/index-filters";
import { Pager } from "@/components/pager";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { incidentsHref } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { readerToday } from "@/lib/zone";
import { IncidentList } from "./incident-list";
import { IncidentPanel } from "./incident-panel";
import { ReportForm } from "./report-form";
import { IndexList } from "@/components/index-parts";

/** One incident, or null when it is gone or not the reader's to see: the screen says so. */
async function openIncident(id: string): Promise<Incident | null> {
  const res = await api(`/incidents/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /incidents/:id failed with ${res.status}`);
  return (await res.json()) as Incident;
}

/**
 * QA-01 to QA-03 (D-100): Incidents in the consultant app. Waiting for
 * review, Reviewed, or All (D-139); Report incident. From 1280 px the open incident, or
 * the report form, is beside the list; under 1280 px each is its own screen.
 * `open`: the incident asked for. `report`: "new", or an incident to change.
 * `client`: the list narrowed to one individual. `about`: who a new report is about.
 * D-131, the index page standard: the line of what waits and Report incident, then the filters (Status first,
 * kept as `?view=`; the individual beside it from 1280 px and in the Filters panel under that), the list. A
 * list, not a table: the open incident sits beside it.
 */
export async function IncidentsScreen({ view: asked, open, client, report, about, page }: { page: number; view?: FieldIncidentTab; open?: string; client?: string; report?: string; about?: string }) {
  const words = await getWords();
  const w = words.t.incidents;
  const [opened, changing] = await Promise.all([open ? openIncident(open) : null, report && report !== "new" ? openIncident(report) : null]);
  // A notice opens an incident with no tab: the tab is the one it is on.
  const view: FieldIncidentTab = asked ?? (opened?.review ? "reviewed" : "waiting");
  const q = new URLSearchParams({ view, page: String(page), ...(client ? { client } : {}) });
  const [list, options, today] = await Promise.all([read<List_>(`/incidents?${q}`), read<IncidentOptions>("/incidents/options"), readerToday()]);
  const named = client ? options.clients.find((c) => c.id === client) : undefined;
  const filter = named ? client! : null;
  const forming = report === "new" || (!!changing && changing.can.edit && changing.mine);
  const id = forming ? null : (opened?.id ?? (open ? null : (list.items[0]?.id ?? null)));
  const shown = forming ? null : open ? opened : id ? await openIncident(id) : null;
  const alone = forming || open !== undefined;
  const back = incidentsHref(view, { client: filter });
  // Under 1280 px an incident's own screen, or the form, leaves the list out.
  const listOnly = alone ? "max-xl:hidden" : "";
  const line = [list.counts.waiting && w.waitingN(list.counts.waiting), list.myActions && w.actionsN(list.myActions)].filter(Boolean).join(" · ") || w.nothingWaiting;
  const reportHref = incidentsHref(view, { client: filter, report: "new", ...(filter ? { about: filter } : {}) });
  const reportButton = (
    <Link href={reportHref} className="btn btn-primary max-sm:w-full">
      <Plus aria-hidden />
      {w.report}
    </Link>
  );
  const barTitle = forming ? (changing ? w.changeTitle : w.reportTitle) : w.one;
  return (
    <>
      <AppBar
        {...(alone
          ? { start: <span className="xl:hidden"><BackLink href={forming && changing ? incidentsHref(view, { open: changing.id, client: filter }) : back} label={forming ? w.cancelReport : w.back} /></span> }
          : filter
            ? { start: <BackLink href={`/individuals/${filter}`} label={w.backToPerson} /> }
            : {})}
        title={
          alone ? (
            <>
              <span className="xl:hidden">{barTitle}</span>
              <span className="max-xl:hidden">{w.title}</span>
            </>
          ) : (
            w.title
          )
        }
        sync
      />
      <main className={`${PAGE} flex flex-1 flex-col gap-page lg:pb-12 ${alone ? "pb-36" : "pb-28"}`}>
        <div className={`flex flex-col gap-3 ${listOnly}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-secondary">{named ? `${clientName(named)} · ${line}` : line}</p>
            {reportButton}
          </div>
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
                    path="/incidents"
                    title={w.filtersTitle}
                    filters={[
                      // A change closes the open incident or the report form, as the tabs did. With no view asked
                      // (a notice's link), the select shows the one the open incident is on.
                      {
                        key: "view",
                        label: w.views,
                        place: "row",
                        start: asked ? "waiting" : view,
                        resets: ["open", "report", "about"],
                        options: FIELD_INCIDENT_TABS.map((x) => ({ value: x, label: w.view[x], ...(x === "waiting" ? { count: list.counts.waiting } : {}) })),
                      },
                      // One individual, once there are two to choose from.
                      ...(options.clients.length > 1 || filter
                        ? [{ key: "client", label: w.individual, place: "wide" as const, resets: ["open", "report", "about"], options: [{ value: "", label: w.everyone }, ...options.clients.map((c) => ({ value: c.id, label: clientName(c) }))] }]
                        : []),
                    ]}
                  />
              }
            >
              <IncidentList list={list} view={view} client={filter} shown={shown?.id ?? null} today={today} words={words} />
              <Pager page={list.page} pageSize={INCIDENT_PAGE_SIZE} total={list.counts[view]} drops={["open"]} />
            </IndexList>
          </div>
          {forming ? (
            <section aria-label={changing ? w.changeTitle : w.reportTitle} className="min-w-0">
              <ReportForm options={options} was={changing} about={about ?? filter} cancelHref={changing ? incidentsHref(view, { open: changing.id, client: filter }) : back} />
            </section>
          ) : shown ? (
            <section aria-label={w.one} className={`min-w-0 ${alone ? "" : "max-xl:hidden"}`}>
              <IncidentPanel x={shown} view={view} client={filter} today={today} words={words} />
            </section>
          ) : (
            alone && (
              <Card>
                <CardBody>
                  <EmptyState icon={<ShieldAlert aria-hidden />} title={w.notFound} description={w.notFoundText} />
                </CardBody>
              </Card>
            )
          )}
        </div>
      </main>
    </>
  );
}
