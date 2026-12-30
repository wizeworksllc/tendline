import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CENTER_SERVICE_SORTS, CENTER_SERVICE_SORT_START, listSort, sortRows } from "@tendline/contracts";
import { Tag } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { serviceColumns, ServicesTable } from "@/app/regional-centers/record-tables";
import { getPartner, getPartnerServices } from "../../../data";
import { partnerForm } from "../../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.services };
}

/** D-179: every service this partner pays for, the ended ones too, with its codes and rate. As on a Regional Center (D-161). */
export default async function PartnerServicesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can, { t }] = await Promise.all([params, searchParams, rights(), getWords()]);
  const [one, list] = await Promise.all([getPartner(id), getPartnerServices(id)]);
  if (!one || !list) notFound();
  const w = t.office.partners;
  const rows = sortRows(list.services, listSort(asked.sort, CENTER_SERVICE_SORTS, CENTER_SERVICE_SORT_START), {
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
        <TabLede text={w.servicesText}>
          {can.settings && one.facility.active && <Link href={partnerForm.newService(id)} className="btn">{t.office.centers.form.addService}</Link>}
        </TabLede>
        <IndexList toolbar={rows.length > ONE_PAGE ? <IndexFilters filters={[]} find="findService" sorts={{ columns: Object.values(serviceColumns(t)), start: CENTER_SERVICE_SORT_START }} /> : undefined}>
          {rows.length ? (
            <ListRows rows={rows.map((s) => ({ id: s.id, text: [s.name, s.vendorNumber, s.serviceCode, s.subCode].filter(Boolean).join(" ") }))} empty={empty(t.office.records.center.noMatch, t.office.centers.noMatchText)}>
              <ServicesTable partnerId={id} items={rows} />
            </ListRows>
          ) : (
            empty(w.noServices, w.noServicesText)
          )}
        </IndexList>
      </div>
    </ListSearch>
  );
}
