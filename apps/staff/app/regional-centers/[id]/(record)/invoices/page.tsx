import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { BILLING_STATES, CENTER_INVOICE_SORTS, CENTER_INVOICE_SORT_START, listSize, listSort, pageRows, sortRows } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { Receipt } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { monthCents } from "../../../centers";
import { getCenterInvoices } from "../../../data";
import { invoiceColumns, InvoicesTable } from "../../../record-tables";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.invoices };
}

/** BILL-05, BILL-06, D-161: this month so far and the months before it, since the center's first visit. A row opens its worksheet. */
export default async function CenterInvoicesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, { lang, t, terms }] = await Promise.all([params, searchParams, getWords()]);
  const list = await getCenterInvoices(id);
  if (!list) notFound();
  const w = t.office.centers;
  const state = BILLING_STATES.find((s) => s === asked.state);
  const rows = sortRows(list.months.filter((m) => !state || m.state === state), listSort(asked.sort, CENTER_INVOICE_SORTS, CENTER_INVOICE_SORT_START), {
    month: (m) => m.month,
    amount: monthCents,
    state: (m) => BILLING_STATES.indexOf(m.state),
  });
  const shown = pageRows(rows, asked.page, listSize(asked.size));
  return (
    <IndexList
      toolbar={
        list.months.length > ONE_PAGE ? (
          <IndexFilters
            find="findFilter"
            filters={[
              {
                key: "state",
                label: w.state,
                icon: "status",
                options: [
                  { value: "", label: listPageWords(lang).bar.all, count: list.months.length },
                  ...BILLING_STATES.map((s) => ({ value: s, label: terms.billingState[s], count: list.months.filter((m) => m.state === s).length })),
                ],
              },
            ]}
            sorts={{ columns: Object.values(invoiceColumns(t)), start: CENTER_INVOICE_SORT_START }}
          />
        ) : undefined
      }
    >
      {rows.length ? (
        <>
          <InvoicesTable centerId={id} thisMonth={list.today.slice(0, 7)} items={shown.items} />
          <ListFoot page={shown.page} total={shown.total} />
        </>
      ) : (
        <Card>
          <CardBody>
            <EmptyState size="sm" icon={<Receipt aria-hidden />} title={t.office.records.center.noMatch} />
          </CardBody>
        </Card>
      )}
    </IndexList>
  );
}
