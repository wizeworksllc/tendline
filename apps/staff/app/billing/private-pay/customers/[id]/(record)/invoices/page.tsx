import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CUSTOMER_INVOICE_SORTS, CUSTOMER_INVOICE_SORT_START, listSort, sortRows } from "@tendline/contracts";
import { Receipt } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { invoiceName, invoiceState } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { invoiceColumns, InvoicesTable } from "../../../../customer-invoices";
import { getCustomer } from "../../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.invoices };
}

/** BILL-07, D-161: every invoice of this customer, the newest first. One not issued yet is on top. */
export default async function CustomerInvoicesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can, { lang, t }] = await Promise.all([params, searchParams, rights(), getWords()]);
  const cu = await getCustomer(id);
  if (!cu) notFound();
  const w = t.office.customers;
  const rows = sortRows(cu.invoices, listSort(asked.sort, CUSTOMER_INVOICE_SORTS, CUSTOMER_INVOICE_SORT_START), {
    invoice: (i) => invoiceName(i, lang),
    issued: (i) => i.issuedOn ?? "9999",
    total: (i) => i.amountCents,
    owed: (i) => i.owedCents,
    state: (i) => invoiceState(i, lang).text,
  });
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<Receipt aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <IndexList toolbar={rows.length > ONE_PAGE ? <IndexFilters filters={[]} find="findInvoice" sorts={{ columns: Object.values(invoiceColumns(t)), start: CUSTOMER_INVOICE_SORT_START }} /> : undefined}>
        {rows.length ? (
          <ListRows rows={rows.map((i) => ({ id: i.id, text: `${invoiceName(i, lang)} ${i.memo ?? ""}` }))} empty={empty(t.office.records.staff.noMatch, t.office.records.staff.noMatchText)}>
            <InvoicesTable cu={cu} items={rows} canBill={can.billing} />
          </ListRows>
        ) : (
          empty(w.noInvoices, cu.rates.length ? w.startOne : w.rateThenInvoice)
        )}
      </IndexList>
    </ListSearch>
  );
}
