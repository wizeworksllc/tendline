import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { INCIDENT_PAGE_SIZE, INCIDENT_VIEWS, type IncidentView } from "@tendline/contracts";
import { ShieldAlert } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexFilters } from "@/components/index-filters";
import { IndexList } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { StateLabel } from "@/components/state-label";
import { SettingsLinks } from "@/components/settings/settings-links";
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
 * D-131, the index page standard: the header, then Status as the one filter (it starts on Waiting; the office's
 * Special reports is one of its choices), the table and its pager. Table only: an incident is found by its day.
 */
export default async function IncidentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  // D-102: Special reports is the office's own list, a choice beside the views over incidents.
  const special = raw.view === "special";
  const view: IncidentView = INCIDENT_VIEWS.find((v) => v === raw.view) ?? "waiting";
  const [list, options, all] = await Promise.all([listIncidents({ view, page: special ? undefined : raw.page }), incidentOptions(), getWords()]);
  const { lang, t: words, terms, f } = all;
  const reports = special && list.specialDue !== null ? await listSpecialReports() : null;
  const now = options.now;
  const t = words.quality.incidents;
  const statuses: { value: string; label: string; count: number }[] = INCIDENT_VIEWS.map((v) => ({ value: v, label: terms.incidentView[v], count: list.counts[v] }));
  if (list.specialDue !== null) statuses.push({ value: "special", label: words.quality.special.tab, count: list.specialDue });

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={t.title}
        description={list.reviews ? t.ledeReviewer(list.counts.waiting) : t.ledeReader}
        actions={
          <>
            {/* D-104: the setting behind the page, for the office. */}
            <SettingsLinks slugs={["incident-kinds"]} />
            {/* D-131: ten fields, so the report is a page of its own. */}
            <Link href="/incidents/new" className="btn btn-primary">{t.report}</Link>
          </>
        }
      />
      {/* D-143: the toolbar is the top of the list's card. Special reports are two lists, so there it is a card of its own. */}
      <IndexList
        cards={Boolean(reports)}
        toolbar={<IndexFilters path="/incidents" title={t.title} filters={[{ key: "view", label: t.shown, place: "row", start: "waiting", options: statuses }]} />}
      >
        {reports ? (
          <SpecialList list={reports} words={all} />
        ) : list.items.length ? (
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{t.colWhen}</th>
                  <th scope="col">{t.colKind}</th>
                  <th scope="col">{t.colClient}</th>
                  <th scope="col">{t.colReporter}</th>
                  <th scope="col" className="text-end">{t.colActions}</th>
                  <th scope="col">{t.colState}</th>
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
                      <td data-label={t.colClient}>{clientLabel(x, t)}</td>
                      <td data-label={t.colReporter} className="whitespace-nowrap">{x.reportedBy.name}</td>
                      <td data-label={t.colActions} className="text-end tabular-nums">{x.openActions}</td>
                      <td>{x.reviewed ? <StateLabel text={t.reviewed} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}</td>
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
        {!reports && <Pager page={list.page} pageSize={INCIDENT_PAGE_SIZE} total={list.counts[view]} />}
      </IndexList>
    </div>
  );
}
