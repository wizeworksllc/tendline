import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSize, FIELD_INCIDENT_TABS, incidentSortStart, type FieldIncidentTab, type Incident, type IncidentList as List_, type IncidentOptions } from "@tendline/contracts";
import { Plus, ShieldAlert } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { PageCrumbs } from "@/components/record-parts";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { incidentsHref, reportHref } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { readerToday } from "@/lib/zone";
import { incidentColumns, IncidentList } from "./incident-list";
import { IncidentPanel } from "./incident-panel";

/** One incident, or null when it is gone or not the reader's to see: the screen says so. */
export async function openIncident(id: string): Promise<Incident | null> {
  const res = await api(`/incidents/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /incidents/:id failed with ${res.status}`);
  return (await res.json()) as Incident;
}

/**
 * QA-01 to QA-03 (D-100): Incidents in the consultant app. Waiting for
 * review, Reviewed, or All (D-139); Report incident. The list is a table, as in the
 * office (D-151). An open incident is a page of its own at every
 * width, with the way back to the list; reporting or changing one is a modal (D-152).
 * `open`: the incident asked for.
 * `client`: the list narrowed to one individual.
 * D-131, D-159, the index page standard: the line of what waits and Report incident, then the search bar (Status,
 * kept as `?view=`, and the individual), then the table. sort, size: as the address says them; the API reads them.
 */
export async function IncidentsScreen({ view: asked, open, client, page, sort, size }: { page: number; sort: string | undefined; size: string | undefined; view?: FieldIncidentTab; open?: string; client?: string }) {
  const words = await getWords();
  const w = words.t.incidents;
  const opened = open ? await openIncident(open) : null;
  // A notice opens an incident with no tab: the tab is the one it is on.
  const view: FieldIncidentTab = asked ?? (opened?.review ? "reviewed" : "waiting");
  const q = new URLSearchParams({ view, page: String(page), size: String(listSize(size)), ...(sort ? { sort } : {}), ...(client ? { client } : {}) });
  const [list, options, today] = await Promise.all([read<List_>(`/incidents?${q}`), read<IncidentOptions>("/incidents/options"), readerToday()]);
  const named = client ? options.clients.find((c) => c.id === client) : undefined;
  const filter = named ? client! : null;
  const back = incidentsHref(view, { client: filter });
  const line = [list.counts.waiting && w.waitingN(list.counts.waiting), list.myActions && w.actionsN(list.myActions)].filter(Boolean).join(" · ") || w.nothingWaiting;
  if (open !== undefined) {
    const title = w.one;
    return (
      <>
        <AppBar
          start={<BackLink href={back} label={w.back} className="lg:hidden" />}
          crumb={<PageCrumbs items={[{ label: w.title, href: back }, { label: title }]} />}
          title={title}
          sync
        />
        <main className={`${PAGE} flex flex-1 flex-col gap-page pb-36 lg:pb-12`}>
          {opened ? (
            <IncidentPanel x={opened} today={today} words={words} />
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
            <Link href={reportHref(filter)} scroll={false} className="btn btn-primary">
              <Plus aria-hidden />
              {w.report}
            </Link>
          }
        >
          {named ? `${clientName(named)} · ${line}` : line}
        </PageLede>
        <IndexList
          toolbar={
            <IndexFilters
              sorts={{ columns: Object.values(incidentColumns(words.t)), start: incidentSortStart(view) }}
              filters={[
                {
                  key: "view",
                  label: w.views,
                  icon: "status",
                  start: "waiting",
                  resets: ["sort"],
                  options: FIELD_INCIDENT_TABS.map((x) => ({ value: x, label: w.view[x], count: list.counts[x] })),
                },
                // One individual, once there are two to choose from.
                ...(options.clients.length > 1 || filter
                  ? [{ key: "client", label: w.individual, icon: "people" as const, options: [{ value: "", label: w.everyone }, ...options.clients.map((c) => ({ value: c.id, label: clientName(c) }))] }]
                  : []),
              ]}
            />
          }
        >
          <IncidentList list={list} view={view} client={filter} today={today} words={words} />
          {list.items.length > 0 && <ListFoot page={list.page} total={list.counts[view]} />}
        </IndexList>
      </main>
    </>
  );
}
