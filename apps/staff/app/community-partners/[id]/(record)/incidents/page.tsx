import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { INCIDENT_VIEWS, incidentSortStart, listSize } from "@tendline/contracts";
import { ShieldAlert } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { incidentOptions, listIncidents } from "@/app/incidents/data";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { getPartner } from "../../../data";
import { incidentColumns, IncidentsTable } from "../../../record-tables";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.incidents };
}

/** QA-01, QA-02, D-161: every incident about the individuals here that the reader may see. */
export default async function PartnerIncidentsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, { t, terms }] = await Promise.all([params, searchParams, getWords()]);
  const one = await getPartner(id);
  if (!one?.incidents) notFound();
  const view = INCIDENT_VIEWS.find((v) => v === asked.view) ?? "all";
  const [list, { now }] = await Promise.all([listIncidents({ facility: id, view, sort: asked.sort, size: String(listSize(asked.size)), page: asked.page }), incidentOptions()]);
  const w = t.office.records.partner;
  return (
    <div className="flex flex-col gap-page">
      <TabLede text={w.noIncidentsText}>
        <Link href="/incidents/new" className="btn">{w.addIncident}</Link>
      </TabLede>
      <IndexList
        toolbar={
          list.counts.all > ONE_PAGE ? (
            <IndexFilters
              find="findFilter"
              filters={[{ key: "view", label: t.quality.incidents.shown, icon: "status", start: "all", resets: ["sort"], options: INCIDENT_VIEWS.map((v) => ({ value: v, label: terms.incidentView[v], count: list.counts[v] })) }]}
              sorts={{ columns: Object.values(incidentColumns(t)), start: incidentSortStart(view) }}
            />
          ) : undefined
        }
      >
        {list.items.length ? (
          <>
            <IncidentsTable items={list.items} today={now.day} view={view} />
            <ListFoot page={list.page} total={list.counts[view]} />
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<ShieldAlert aria-hidden />} title={w.noIncidents} description={terms.incidentViewEmpty[view]} />
            </CardBody>
          </Card>
        )}
      </IndexList>
    </div>
  );
}
