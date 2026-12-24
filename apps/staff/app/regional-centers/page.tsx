import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CENTER_LIST_STATUSES } from "@tendline/contracts";
import { Landmark, Plus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ActList } from "@/components/act-list";
import { IndexList } from "@/components/index-parts";
import { RowResults, RowSearchProvider } from "@/components/row-search";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listTodo } from "./centers";
import { CentersTable, centerText } from "./centers-table";
import { getCenters } from "./data";
import { CentersToolbar } from "./filters";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.title };
}

/**
 * PLAT-07 (D-114): every Regional Center: what each still needs, then who it sends, who works with it and last month's invoice.
 * D-131, the index page standard: the header, To do, then the toolbar (Status, which starts on In use, and the
 * search by name or county) and the table.
 */
export default async function RegionalCentersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ status: asked }, list, { lang, t }, can] = await Promise.all([searchParams, getCenters(), getWords(), rights()]);
  const w = t.office.centers;
  const status = CENTER_LIST_STATUSES.find((s) => s === asked) ?? "active";
  const of = (s: (typeof CENTER_LIST_STATUSES)[number]) => list.items.filter((c) => s === "all" || c.active === (s === "active"));
  const shown = of(status);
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
      <ActList title={t.office.billing.home.todo.title} lines={listTodo(list, can, lang)} />
      {list.items.length ? (
        <RowSearchProvider>
          {/* D-143: the toolbar is the top of the list's card. */}
          <IndexList toolbar={<CentersToolbar statuses={CENTER_LIST_STATUSES.map((s) => ({ value: s, label: { active: w.inUse, retired: w.retired, all: w.everyCenter }[s], count: of(s).length }))} />}>
            {shown.length ? (
              <RowResults texts={shown.map(centerText)} empty={empty(w.noMatch, w.noMatchText)}>
                <CentersTable list={{ ...list, items: shown }} />
              </RowResults>
            ) : (
              status === "active" ? empty(w.noneInUse, w.noneInUseText) : empty(w.noneRetired, w.noneRetiredText)
            )}
          </IndexList>
        </RowSearchProvider>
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
