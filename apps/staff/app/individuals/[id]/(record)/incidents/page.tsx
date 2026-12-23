import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { INCIDENT_PAGE_SIZE } from "@tendline/contracts";
import { ShieldAlert } from "@tendline/ui/icons";
import { Pager } from "@/components/pager";
import { StateLabel } from "@/components/state-label";
import { TabLede } from "@/components/tab-lede";
import { incidentOptions, listIncidents } from "@/app/incidents/data";
import { IncidentDialog } from "@/app/incidents/dialogs";
import { getWords } from "@/lib/lang";
import { kindName } from "@/lib/incidents";
import { getClient } from "../../../data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.quality.incidents.title };
}

/** QA-02: a client's incidents, for those who see the client. Newest first; each opens in full. */
export default async function ClientIncidentsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();
  const [list, options, { lang, t: words, terms, f }] = await Promise.all([listIncidents({ view: "all", client: id, page: (await searchParams).page }), incidentOptions(), getWords()]);
  const t = words.quality.incidents;
  const today = options.now.day;
  return (
    <section aria-labelledby="incidents-title" className="flex flex-col gap-4">
      <h2 id="incidents-title" className="sr-only">{t.title}</h2>
      <TabLede text={t.clientTab}>
        <IncidentDialog options={options} now={options.now} clientId={id} trigger={<button type="button" className="btn">{t.report}</button>} />
      </TabLede>
      {list.items.length ? (
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{t.colWhen}</th>
                <th scope="col">{t.colKind}</th>
                <th scope="col">{t.colReporter}</th>
                <th scope="col" className="text-end">{t.colActions}</th>
                <th scope="col">{t.colState}</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((x) => {
                const when = f.label(f.dayTime(x.occurredAt, today));
                const kind = kindName(x.kind, lang, terms);
                return (
                  <tr key={x.id} className="row-link-host">
                    <th scope="row" className="font-normal whitespace-nowrap">
                      <Link href={`/incidents/${x.id}`} className="row-link font-semibold" aria-label={t.openIncident(kind, when)}>{when}</Link>
                    </th>
                    <td data-label={t.colKind}>{kind}</td>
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
            <EmptyState icon={<ShieldAlert aria-hidden />} title={t.clientNone} />
          </CardBody>
        </Card>
      )}
      <Pager page={list.page} pageSize={INCIDENT_PAGE_SIZE} total={list.counts.all} />
    </section>
  );
}
