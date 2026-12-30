import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CENTER_AUTHORIZATION_SORTS, CENTER_AUTHORIZATION_SORT_START, CENTER_AUTHORIZATION_VIEWS, listSort, sortRows, type CenterAuthorization, type CenterAuthorizationView } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows, ListTiles } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { fullName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { authorizationColumns, AuthorizationsTable } from "@/app/regional-centers/record-tables";
import { getPartnerAuthorizations } from "../../../data";
import { partnerAuthorizations } from "../../../partners";

const IN_VIEW: Record<CenterAuthorizationView, (a: CenterAuthorization) => boolean> = { all: () => true, open: (a) => a.open, ending: (a) => a.ending, ended: (a) => !a.open };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.authorizations };
}

/** AUTH-01, AUTH-04, D-179: every authorization on a service this partner pays for, what ends first on top. As on a Regional Center (D-161). */
export default async function PartnerAuthorizationsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can, { t }] = await Promise.all([params, searchParams, rights(), getWords()]);
  if (!can.see.authorizations) notFound();
  const list = await getPartnerAuthorizations(id);
  if (!list) notFound();
  const w = t.office.centers;
  const r = t.office.records.center;
  const view = CENTER_AUTHORIZATION_VIEWS.find((v) => v === asked.view) ?? "all";
  const count = (v: CenterAuthorizationView) => list.items.filter(IN_VIEW[v]).length;
  const sort = listSort(asked.sort, CENTER_AUTHORIZATION_SORTS, CENTER_AUTHORIZATION_SORT_START);
  const rows = sortRows(list.items.filter(IN_VIEW[view]), sort, {
    client: (a) => fullName(a.client),
    service: (a) => a.service.name,
    used: (a) => a.unitsUsed / a.unitsApproved,
    // An ended one waits under the open ones, whichever way the days run.
    ends: (a) => a.endDate,
  });
  const ordered = sort.key === "ends" && !asked.sort ? [...rows.filter((a) => a.open), ...rows.filter((a) => !a.open).reverse()] : rows;
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<FileText aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <IndexList
        toolbar={
          list.items.length > ONE_PAGE ? (
            <IndexFilters
              find="find"
              filters={[{ key: "view", label: w.state, icon: "status", start: "all", options: CENTER_AUTHORIZATION_VIEWS.map((v) => ({ value: v, label: r.view[v], count: count(v) })) }]}
              sorts={{ columns: Object.values(authorizationColumns(t)), start: CENTER_AUTHORIZATION_SORT_START }}
            />
          ) : undefined
        }
        numbers={
          list.items.length ? (
            <ListTiles
              label={t.office.records.tab.authorizations}
              tiles={[
                { key: "all", label: r.allAuthorizations, value: list.items.length, tone: "main", href: partnerAuthorizations(id, "all"), on: view === "all" },
                { key: "open", label: r.openNow, short: r.view.open, value: count("open"), tone: "step", href: partnerAuthorizations(id, "open"), on: view === "open" },
                { key: "ending", label: r.view.ending, value: count("ending"), sub: w.next30, tone: "short", href: partnerAuthorizations(id, "ending"), on: view === "ending" },
              ]}
            />
          ) : undefined
        }
      >
        {ordered.length ? (
          <ListRows rows={ordered.map((a) => ({ id: a.id, text: `${fullName(a.client)} ${a.client.uci ?? ""} ${a.service.name} ${a.number}` }))} empty={empty(r.noMatch, w.noMatchText)}>
            <AuthorizationsTable items={ordered} today={list.today} />
          </ListRows>
        ) : list.items.length ? (
          empty(r.noMatch, view === "ending" ? w.noEnding : t.clients.list.noneFiltered)
        ) : (
          empty(r.noAuthorizations, t.office.partners.noAuthorizationsText)
        )}
      </IndexList>
    </ListSearch>
  );
}
