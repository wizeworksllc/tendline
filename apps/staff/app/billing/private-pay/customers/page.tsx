import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Building2, Plus, Upload } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ActList } from "@/components/act-list";
import { IndexList } from "@/components/index-parts";
import { getWords } from "@/lib/lang";
import { BASE } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { byMoney, setupLines } from "../customers";
import { CustomerFilters, CustomerSearch, CustomersTable } from "../customers-table";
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
export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const [{ view }, { customers }, can] = await Promise.all([searchParams, getCustomers(), rights()]);
  const { lang, t } = await getWords();
  const w = t.office.customers;
  const inactive = view === "inactive";
  const everyone = view === "all";
  const active = customers.filter((cu) => cu.active);
  const rows = customers.filter((cu) => everyone || cu.active !== inactive).sort(byMoney);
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
      {can.billing && <ActList title={w.setup.title} lines={setupLines(customers, lang)} />}
      {customers.length ? (
        <CustomerSearch>
          {/* D-143: the toolbar is the top of the list's card. */}
          <IndexList
            toolbar={
          <CustomerFilters
            statuses={[
              { value: "all", label: w.allTab, count: customers.length },
              { value: "active", label: w.active, count: active.length },
              { value: "inactive", label: w.inactiveTab, count: customers.length - active.length },
            ]}
          />
            }
          >
          {rows.length ? (
            <CustomersTable rows={rows} />
          ) : (
            <Card>
              <CardBody>
                <p className="text-secondary">{inactive ? w.noneInactive : w.noneActive}</p>
              </CardBody>
            </Card>
          )}
          </IndexList>
        </CustomerSearch>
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
