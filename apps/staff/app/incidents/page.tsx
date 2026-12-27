import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { INCIDENT_VIEWS, incidentSortStart, listSize, type IncidentSort, type IncidentView } from "@tendline/contracts";
import { ShieldAlert } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import { IndexList, OpenCell, OpenHead } from "@tendline/ui/index-parts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { IndexFilters, ListFoot, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { kindName, clientLabel } from "@/lib/incidents";
import { incidentOptions, listIncidents, listSpecialReports } from "./data";
import { SpecialList } from "./special-list";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.quality.incidents.title };
}

/**
 * QA-01, QA-02: incidents the reader sees. Those who review get Waiting (the
 * longest wait first), Reviewed and the ones they reported; anyone else gets
 * the same choices over what they see. D-64: the day is the row's one link.
 * D-131, the index page standard: the header, the special reports still to finish as an alert, then Status as the one filter
 * (it starts on Waiting; the office's Special reports is one of its choices), the table and its foot (D-159). Table only: an incident is found by its day.
 */
export default async function IncidentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  // D-102: Special reports is the office's own list, a choice beside the views over incidents.
  const special = raw.view === "special";
  const view: IncidentView = INCIDENT_VIEWS.find((v) => v === raw.view) ?? "waiting";
  const [list, options, all] = await Promise.all([listIncidents({ view, sort: raw.sort, size: String(listSize(raw.size)), page: special ? undefined : raw.page }), incidentOptions(), getWords()]);
  const { lang, t: words, terms, f } = all;
  const toFinish = list.specialDue !== null ? await listSpecialReports() : null;
  const reports = special ? toFinish : null;
  const start = incidentSortStart(view);
  const now = options.now;
  const t = words.quality.incidents;
  const statuses: { value: string; label: string; count: number }[] = INCIDENT_VIEWS.map((v) => ({ value: v, label: terms.incidentView[v], count: list.counts[v] }));
  if (list.specialDue !== null) statuses.push({ value: "special", label: words.quality.special.tab, count: list.specialDue });
  const s = words.quality.special;
  const columns: Record<IncidentSort, SortColumn<IncidentSort>> = {
    when: { key: "when", label: t.colWhen, holds: "date" },
    kind: { key: "kind", label: t.colKind, holds: "text" },
    client: { key: "client", label: t.colClient, holds: "text" },
    reporter: { key: "reporter", label: t.colReporter, holds: "text" },
    state: { key: "state", label: t.colState, holds: "status" },
  };
  const head = (key: IncidentSort, className?: string) => <SortHead column={columns[key]} start={start} {...(className ? { className } : {})} />;

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={t.title}
        description={list.reviews ? t.ledeReviewer(list.counts.waiting) : t.ledeReader}
        actions={
          <>
            <SetUp page="incidents" />
            {/* D-131: ten fields, so the report is a page of its own. */}
            <Link href="/incidents/new" className="btn btn-primary">{t.report}</Link>
          </>
        }
      />
      {toFinish && !special && (
        <PageAlerts
          name="incidents"
          groups={[
            {
              key: "special",
              tone: toFinish.due.some((x) => (x.dueInMinutes ?? 0) < 0) ? "error" : "warning",
              title: s.dueTitle(toFinish.due.length),
              // A report that moved on to its next step is news again.
              ids: toFinish.due.map((x) => `${x.id}:${x.next}`),
              items: toFinish.due.map((x) => ({
                id: `${x.id}:${x.next}`,
                title: clientLabel({ client: x.client, clientHidden: false }, t),
                text: kindName(x.kind, lang, terms),
                ...(x.dueInMinutes !== null ? { aside: s.left(x.dueInMinutes) } : {}),
                facts: [{ label: s.colNext, value: s.next[x.next], warn: (x.dueInMinutes ?? 0) < 0 }],
                act: { label: words.shared.index.open, href: `/incidents/${x.incidentId}` },
              })),
              list: { href: "/incidents?view=special", label: s.dueList },
            },
          ]}
        />
      )}
      <IndexList
        cards={Boolean(reports)}
        toolbar={
          <IndexFilters
            filters={[{ key: "view", label: t.shown, icon: "status", start: "waiting", resets: ["sort"], options: statuses }]}
            {...(reports ? {} : { sorts: { columns: Object.values(columns), start } })}
          />
        }
      >
        {reports ? (
          <SpecialList list={reports} words={all} />
        ) : list.items.length ? (
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  {head("when")}
                  {head("kind")}
                  {head("client")}
                  {head("reporter", "hidden @3xl:table-cell")}
                  <th scope="col" className="hidden text-end whitespace-nowrap @4xl:table-cell">{t.colActions}</th>
                  {head("state")}
                  <OpenHead label={words.shared.index.open} />
                </tr>
              </thead>
              <tbody>
                {list.items.map((x) => {
                  const when = f.label(f.dayTime(x.occurredAt, now.day));
                  const kind = kindName(x.kind, lang, terms);
                  return (
                    <tr key={x.id} className="row-link-host">
                      <th scope="row" className="font-normal whitespace-nowrap">
                        <Link href={`/incidents/${x.id}`} className="row-link font-semibold" aria-label={t.openIncident(kind, when)}>{when}</Link>
                      </th>
                      <td data-label={t.colKind}>{kind}</td>
                      <td data-label={t.colClient}>
                        <span className="flex min-w-0 items-center gap-3">
                          {x.client && <PersonAvatar name={`${x.client.firstName} ${x.client.lastName}`} photoId={null} size="sm" label={false} className="flex-none max-sm:hidden" />}
                          <span className="min-w-0">{clientLabel(x, t)}</span>
                        </span>
                      </td>
                      <td data-label={t.colReporter} className="hidden whitespace-nowrap @3xl:table-cell">
                        <span className="flex items-center gap-2">
                          <PersonAvatar name={x.reportedBy.name} photoId={null} size="xs" label={false} className="flex-none" />
                          {x.reportedBy.name}
                        </span>
                      </td>
                      <td data-label={t.colActions} className="hidden text-end tabular-nums @4xl:table-cell">{x.openActions}</td>
                      <td>{x.reviewed ? <StateLabel text={t.reviewed} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}</td>
                      <OpenCell />
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<ShieldAlert aria-hidden />} title={terms.incidentView[view]} description={terms.incidentViewEmpty[view]} />
            </CardBody>
          </Card>
        )}
        {!reports && <ListFoot page={list.page} total={list.counts[view]} />}
      </IndexList>
    </div>
  );
}
