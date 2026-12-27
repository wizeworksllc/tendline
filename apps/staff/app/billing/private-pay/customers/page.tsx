import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Building2, Plus, Upload } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ActAlerts } from "@/components/act-list";
import { listSort, sortRows } from "@tendline/contracts";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { getWords } from "@/lib/lang";
import { BASE } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { byMoney, setupLines } from "../customers";
import { CustomersTable } from "../customers-table";
import { CUSTOMER_SORTS, CUSTOMER_SORT_START, customerColumns, customerText } from "../customer-list";
import { getCustomers } from "../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.customers.listTitle };
}

/**
 * BILL-07 (D-110): the facilities and agencies billed directly: what stops one
 * from being billed, then each with its rates today, the work nobody billed and
 * what it owes, the most overdue first.
 * D-131: Active and Inactive are the Status filter of the one list (`?view=inactive`), not tabs. Customers
 * are agencies and facilities, records rather than people, so the list is a table only.
 */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ view?: string; sort?: string }> }) {
  const [{ view, sort }, { customers }, can] = await Promise.all([searchParams, getCustomers(), rights()]);
  const { lang, t } = await getWords();
  const w = t.office.customers;
  const inactive = view === "inactive";
  const everyone = view === "all";
  const active = customers.filter((cu) => cu.active);
  // Between two the sort finds the same, the one that owes the most comes first.
  const rows = sortRows(customers.filter((cu) => everyone || cu.active !== inactive).sort(byMoney), listSort(sort, CUSTOMER_SORTS, CUSTOMER_SORT_START), {
    name: (cu) => cu.name,
    terms: (cu) => cu.termsDays,
    work: (cu) => cu.unbilled?.amountCents ?? 0,
    owed: (cu) => cu.openCents,
    late: (cu) => cu.daysLate,
  });
  const actions = (
    <>
      {/* PLAT-13: many at once from a spreadsheet. Billing alone may not import. */}
      {can.dataImport && (
        <Link href="/settings/import?kind=customers" className="btn">
          <Upload aria-hidden />
          {w.import}
        </Link>
      )}
      {/* D-131: up to twelve fields, so Add customer is a page of its own. */}
      {can.billing && (
        <Link href={`${BASE}/customers/new`} className="btn btn-primary">
          <Plus aria-hidden />
          {t.office.ppDialog.addCustomer}
        </Link>
      )}
    </>
  );
  return (
    <div className="flex flex-col gap-page">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><Link href={BASE}>{t.office.privatePay.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
      <PageHeader title={w.title} description={w.text} actions={customers.length > 0 && (can.billing || can.dataImport) && actions} />
      {can.billing && <ActAlerts name="customers" lines={setupLines(customers, lang)} />}
      {customers.length ? (
        <ListSearch>
          <IndexList
            toolbar={
              <IndexFilters
                find="findCustomer"
                filters={[
                  {
                    key: "view",
                    label: w.status,
                    icon: "status",
                    start: "active",
                    options: [
                      { value: "all", label: w.allTab, count: customers.length },
                      { value: "active", label: w.active, count: active.length },
                      { value: "inactive", label: w.inactiveTab, count: customers.length - active.length },
                    ],
                  },
                ]}
                sorts={{ columns: Object.values(customerColumns(t)), start: CUSTOMER_SORT_START }}
              />
            }
          >
          {rows.length ? (
            <ListRows
              rows={rows.map((cu) => ({ id: cu.id, text: customerText(cu) }))}
              empty={<Card><CardBody><EmptyState size="sm" title={w.noMatch} description={w.noMatchText} /></CardBody></Card>}
            >
              <CustomersTable rows={rows} />
            </ListRows>
          ) : (
            <Card>
              <CardBody>
                <p className="text-secondary">{inactive ? w.noneInactive : w.noneActive}</p>
              </CardBody>
            </Card>
          )}
          </IndexList>
        </ListSearch>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Building2 aria-hidden />} title={w.emptyTitle} description={w.emptyText} actions={actions} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
