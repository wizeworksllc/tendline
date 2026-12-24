import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CLIENT_SERVICES, SERVICE_LIST_STATUSES } from "@tendline/contracts";
import { Plus, Tag } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexList } from "@/components/index-parts";
import { RowResults, RowSearchProvider } from "@/components/row-search";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { shortOf } from "../regional-centers/centers";
import { listServices } from "../regional-centers/data";
import { ServicesToolbar } from "./filters";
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
  const shown = pick(items, { ...f, status });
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
        <RowSearchProvider>
          <IndexList
            toolbar={
              <ServicesToolbar
                statuses={SERVICE_LIST_STATUSES.map((s) => ({ value: s, label: w.statuses[s], count: n({ status: s }) }))}
                centers={[{ value: "", label: w.everyCenter, count: n({ center: "" }) }, ...centers.map((c) => ({ value: c.id, label: shortOf(c), count: n({ center: c.id }) }))]}
                kinds={[{ value: "", label: w.everyKind, count: n({ kind: "" }) }, ...CLIENT_SERVICES.map((k) => ({ value: k, label: terms.service[k], count: n({ kind: k }) }))]}
              />
            }
          >
            {shown.length ? (
              <RowResults texts={shown.map(serviceText)} empty={empty(w.noMatch, w.noMatchText)}>
                <ServicesTable items={shown} canEdit={can.settings} />
              </RowResults>
            ) : (
              empty(w.noMatch, w.noMatchText)
            )}
          </IndexList>
        </RowSearchProvider>
      ) : (
        empty(w.none, w.noneText)
      )}
    </div>
  );
}
