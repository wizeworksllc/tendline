import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CENTER_LIST_STATUSES, listSort, sortRows } from "@tendline/contracts";
import { Landmark, Plus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ActAlerts } from "@/components/act-list";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { monthShort } from "@/lib/billing";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listTodo } from "./centers";
import { CentersTable, centerText } from "./centers-table";
import { getCenters } from "./data";
import { CENTER_SORT_START, CENTER_SORTS, centerColumns } from "./filters";
import { monthCents } from "./centers";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.title };
}

/**
 * PLAT-07 (D-114): every Regional Center: what each still needs, then who it sends, who works with it and last month's invoice.
 * D-131, D-159, the index page standard: the header, the search bar (Status starts on In use; words find a name or a
 * county), then the table.
 */
export default async function RegionalCentersPage({ searchParams }: { searchParams: Promise<{ status?: string; sort?: string }> }) {
  const [{ status: asked, sort }, list, { lang, t, f }, can] = await Promise.all([searchParams, getCenters(), getWords(), rights()]);
  const w = t.office.centers;
  const status = CENTER_LIST_STATUSES.find((s) => s === asked) ?? "active";
  const of = (s: (typeof CENTER_LIST_STATUSES)[number]) => list.items.filter((c) => s === "all" || c.active === (s === "active"));
  const columns = centerColumns(t, f.label(w.invoiceOf(monthShort(list.lastMonth, lang))));
  const shown = sortRows(of(status), listSort(sort, CENTER_SORTS, CENTER_SORT_START), {
    name: (c) => c.name,
    clients: (c) => c.activeClients,
    ending: (c) => c.ending,
    assigned: (c) => c.assigned?.[0],
    invoice: (c) => c.last && monthCents(c.last),
  });
  const assigned = list.items.some((c) => c.assigned);
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState icon={<Landmark aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={w.title} description={w.lede} actions={
          // D-131: nine fields, so Add Regional Center is a page of its own.
          <>
            <SetUp page="regionalCenters" />
            {can.settings && (
              <Link href="/regional-centers/new" className="btn btn-primary">
                <Plus aria-hidden />
                {w.form.add}
              </Link>
            )}
          </>
        } />
      <ActAlerts name="centers" lines={listTodo(list, can, lang)} />
      {list.items.length ? (
        <ListSearch>
          <IndexList
            toolbar={
              <IndexFilters
                filters={[{ key: "status", label: w.status, icon: "status", start: "active", options: CENTER_LIST_STATUSES.map((s) => ({ value: s, label: { active: w.inUse, retired: w.retired, all: w.everyCenter }[s], count: of(s).length })) }]}
                sorts={{ columns: CENTER_SORTS.filter((k) => k !== "assigned" || assigned).map((k) => columns[k]), start: CENTER_SORT_START }}
                find="findCenter"
              />
            }
          >
            {shown.length ? (
              <ListRows rows={shown.map((c) => ({ id: c.id, text: centerText(c) }))} empty={empty(w.noMatch, w.noMatchText)}>
                <CentersTable items={shown} lastMonth={list.lastMonth} assigned={assigned} />
              </ListRows>
            ) : (
              status === "active" ? empty(w.noneInUse, w.noneInUseText) : empty(w.noneRetired, w.noneRetiredText)
            )}
          </IndexList>
        </ListSearch>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Landmark aria-hidden />}
              title={w.none}
              description={w.noneText}
              actions={<Link href="/billing/private-pay/customers" className="btn">{w.privatePay}</Link>}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
