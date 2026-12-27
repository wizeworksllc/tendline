import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { INCIDENT_VIEWS, incidentSortStart, listSize } from "@tendline/contracts";
import { ShieldAlert } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { TabLede } from "@/components/tab-lede";
import { incidentOptions, listIncidents } from "@/app/incidents/data";
import { getWords } from "@/lib/lang";
import { getClient } from "../../../data";
import { clientIncidentColumns, ClientIncidentsTable } from "../../incidents-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.quality.incidents.title };
}

/** QA-02, D-161: a client's incidents, for those who see the client. Newest first; each opens in full. */
export default async function ClientIncidentsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const client = await getClient(id);
  if (!client) notFound();
  const view = INCIDENT_VIEWS.find((v) => v === asked.view) ?? "all";
  const [list, options, { t: words, terms }] = await Promise.all([
    listIncidents({ view, client: id, sort: asked.sort, size: String(listSize(asked.size)), page: asked.page }),
    incidentOptions(),
    getWords(),
  ]);
  const t = words.quality.incidents;
  return (
    <section aria-labelledby="incidents-title" className="flex flex-col gap-page">
      <h2 id="incidents-title" className="sr-only">{t.title}</h2>
      <TabLede text={t.clientTab}>
        {/* The address holds the individual's ID only, never a name. */}
        <Link href={`/incidents/new?client=${encodeURIComponent(id)}`} className="btn">{t.clientAdd}</Link>
      </TabLede>
      <IndexList
        toolbar={
          list.counts.all > ONE_PAGE ? (
            <IndexFilters
              filters={[{ key: "view", label: t.shown, icon: "status", start: "all", resets: ["sort"], options: INCIDENT_VIEWS.map((v) => ({ value: v, label: terms.incidentView[v], count: list.counts[v] })) }]}
              find="findFilter"
              sorts={{ columns: Object.values(clientIncidentColumns(words)), start: incidentSortStart(view) }}
            />
          ) : undefined
        }
      >
        {list.items.length ? (
          <div className="@container">
            <ClientIncidentsTable items={list.items} today={options.now.day} view={view} />
          </div>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<ShieldAlert aria-hidden />} title={list.counts.all ? t.clientNoMatch : t.clientNone} description={list.counts.all ? terms.incidentViewEmpty[view] : t.clientNoneText} />
            </CardBody>
          </Card>
        )}
        <ListFoot page={list.page} total={list.counts[view]} />
      </IndexList>
    </section>
  );
}
