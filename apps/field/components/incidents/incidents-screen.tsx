import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { FIELD_INCIDENT_TABS, INCIDENT_PAGE_SIZE, type FieldIncidentTab, type Incident, type IncidentList as List_, type IncidentOptions } from "@tendline/contracts";
import { Plus, ShieldAlert } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { DoneBar } from "@/components/done-bar";
import { IndexFilters } from "@/components/index-filters";
import { Pager } from "@/components/pager";
import { PageCrumbs } from "@/components/record-parts";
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
 * review, Reviewed, or All (D-139); Report incident. The list is a table, as in the
 * office (D-151). An open incident, or the report form, is a page of its own at every
 * width, with the way back to the list.
 * `open`: the incident asked for. `report`: "new", or an incident to change.
 * `client`: the list narrowed to one individual. `about`: who a new report is about.
 * D-131, the index page standard: the line of what waits and Report incident, then the filters (Status first,
 * kept as `?view=`, and the individual), then the table.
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
  const alone = forming || open !== undefined;
  const back = incidentsHref(view, { client: filter });
  const line = [list.counts.waiting && w.waitingN(list.counts.waiting), list.myActions && w.actionsN(list.myActions)].filter(Boolean).join(" · ") || w.nothingWaiting;
  const reportHref = incidentsHref(view, { client: filter, report: "new", ...(filter ? { about: filter } : {}) });
  if (alone) {
    const leave = forming && changing ? incidentsHref(view, { open: changing.id, client: filter }) : back;
    const title = forming ? (changing ? w.changeTitle : w.reportTitle) : w.one;
    return (
      <>
        <AppBar
          start={<BackLink href={leave} label={forming ? w.cancelReport : w.back} className="lg:hidden" />}
          crumb={<PageCrumbs items={[{ label: w.title, href: back }, { label: title }]} />}
          title={title}
          sync
        />
        <main className={`${PAGE} flex flex-1 flex-col gap-page pb-36 lg:pb-12`}>
          {forming ? (
            <ReportForm options={options} was={changing} about={about ?? filter} cancelHref={leave} />
          ) : opened ? (
            <IncidentPanel x={opened} view={view} client={filter} today={today} words={words} />
          ) : (
            <Card>
              <CardBody>
                <EmptyState icon={<ShieldAlert aria-hidden />} title={w.notFound} description={w.notFoundText} />
              </CardBody>
            </Card>
          )}
        </main>
      </>
    );
  }
  return (
    <>
      <AppBar {...(filter ? { start: <BackLink href={`/individuals/${filter}`} label={w.backToPerson} /> } : {})} title={w.title} sync />
      <main className={`${PAGE} flex flex-1 flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede
          actions={
            <Link href={reportHref} className="btn btn-primary">
              <Plus aria-hidden />
              {w.report}
            </Link>
          }
        >
          {named ? `${clientName(named)} · ${line}` : line}
        </PageLede>
        <DoneBar label={w.open} />
        <IndexList
          toolbar={
            <IndexFilters
              path="/incidents"
              title={w.filtersTitle}
              filters={[
                {
                  key: "view",
                  label: w.views,
                  place: "row",
                  start: "waiting",
                  resets: ["open", "report", "about", "page"],
                  options: FIELD_INCIDENT_TABS.map((x) => ({ value: x, label: w.view[x], count: list.counts[x] })),
                },
                // One individual, once there are two to choose from.
                ...(options.clients.length > 1 || filter
                  ? [{ key: "client", label: w.individual, place: "wide" as const, resets: ["open", "report", "about", "page"], options: [{ value: "", label: w.everyone }, ...options.clients.map((c) => ({ value: c.id, label: clientName(c) }))] }]
                  : []),
              ]}
            />
          }
        >
          <IncidentList list={list} view={view} client={filter} today={today} words={words} />
          <Pager page={list.page} pageSize={INCIDENT_PAGE_SIZE} total={list.counts[view]} drops={["open"]} />
        </IndexList>
      </main>
    </>
  );
}
