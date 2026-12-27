import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CENTER_SERVICE_SORTS, CENTER_SERVICE_SORT_START, listSort, sortRows } from "@tendline/contracts";
import { Tag } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getCenterPage } from "../../../data";
import { AddServiceLink } from "../../../add-service";
import { serviceColumns, ServicesTable } from "../../../record-tables";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.services };
}

/** PLAT-07, D-161: every service this center pays for, the ended ones too, with its codes and rate. */
export default async function CenterServicesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can, { t }] = await Promise.all([params, searchParams, rights(), getWords()]);
  const c = await getCenterPage(id);
  if (!c) notFound();
  const w = t.office.centers;
  const rows = sortRows(c.services, listSort(asked.sort, CENTER_SERVICE_SORTS, CENTER_SERVICE_SORT_START), {
    service: (s) => s.name,
    code: (s) => `${s.serviceCode} ${s.subCode ?? ""}`,
    rate: (s) => s.currentRate?.rateCents,
  });
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<Tag aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <AddServiceLink center={c} canEdit={can.settings} line={w.servicesText} />
        <IndexList toolbar={rows.length > ONE_PAGE ? <IndexFilters filters={[]} find="findService" sorts={{ columns: Object.values(serviceColumns(t)), start: CENTER_SERVICE_SORT_START }} /> : undefined}>
          {rows.length ? (
            <ListRows rows={rows.map((s) => ({ id: s.id, text: [s.name, s.vendorNumber, s.serviceCode, s.subCode].filter(Boolean).join(" ") }))} empty={empty(t.office.records.center.noMatch, w.noMatchText)}>
              <ServicesTable centerId={c.id} items={rows} />
            </ListRows>
          ) : (
            empty(w.noServices, w.noServicesText)
          )}
        </IndexList>
      </div>
    </ListSearch>
  );
}
