import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CLIENT_SERVICES, listSort, SERVICE_LIST_STATUSES, sortRows } from "@tendline/contracts";
import { Plus, Tag } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { shortOf } from "../regional-centers/centers";
import { listServices } from "../regional-centers/data";
import { SERVICE_SORT_START, SERVICE_SORTS, serviceColumns } from "./filters";
import { pick, serviceText, type ServiceFilters } from "./services";
import { ServicesTable } from "./services-table";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.services.title };
}

/**
 * PLAT-07 (D-147): every service the agency is paid for, at every Regional Center, so nobody has to know
 * which center holds it. The index page standard (D-131): Status starts on In use, then the center and the kind.
 */
export default async function ServicesPage({ searchParams }: { searchParams: Promise<ServiceFilters> }) {
  const [f, items, { t, terms }, can] = await Promise.all([searchParams, listServices(), getWords(), rights()]);
  const w = t.office.services;
  const status = SERVICE_LIST_STATUSES.find((s) => s === f.status) ?? "active";
  const shown = sortRows(pick(items, { ...f, status }), listSort(f.sort, SERVICE_SORTS, SERVICE_SORT_START), {
    name: (s) => s.name,
    center: (s) => shortOf(s.center),
    code: (s) => [s.serviceCode, s.subCode].join(" "),
    vendor: (s) => s.vendorNumber,
    rate: (s) => s.currentRate?.rateCents,
  });
  const n = (over: ServiceFilters) => pick(items, { ...f, status, ...over }).length;
  const centers = [...new Map(items.map((s) => [s.center.id, s.center])).values()].sort((a, b) => shortOf(a).localeCompare(shortOf(b)));
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState icon={<Tag aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={w.title}
        description={w.lede}
        actions={
          <>
            <SetUp page="services" />
            {can.settings && (
              <Link href="/services/new" className="btn btn-primary">
                <Plus aria-hidden />
                {t.office.centers.form.addService}
              </Link>
            )}
          </>
        }
      />
      {items.length ? (
        <ListSearch>
          <IndexList
            toolbar={
              <IndexFilters
                filters={[
                  { key: "status", label: w.status, icon: "status", start: "active", options: SERVICE_LIST_STATUSES.map((s) => ({ value: s, label: w.statuses[s], count: n({ status: s }) })) },
                  { key: "center", label: t.office.centers.center, icon: "center", options: [{ value: "", label: w.everyCenter, count: n({ center: "" }) }, ...centers.map((c) => ({ value: c.id, label: shortOf(c), count: n({ center: c.id }) }))] },
                  { key: "kind", label: w.kind, icon: "kind", options: [{ value: "", label: w.everyKind, count: n({ kind: "" }) }, ...CLIENT_SERVICES.map((k) => ({ value: k, label: terms.service[k], count: n({ kind: k }) }))] },
                ]}
                sorts={{ columns: Object.values(serviceColumns(t)), start: SERVICE_SORT_START }}
                find="findService"
              />
            }
          >
            {shown.length ? (
              <ListRows rows={shown.map((s) => ({ id: s.id, text: serviceText(s) }))} empty={empty(w.noMatch, w.noMatchText)}>
                <ServicesTable items={shown} />
              </ListRows>
            ) : (
              empty(w.noMatch, w.noMatchText)
            )}
          </IndexList>
        </ListSearch>
      ) : (
        empty(w.none, w.noneText)
      )}
    </div>
  );
}
