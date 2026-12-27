import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { CUSTOMER_INVOICE_SORT_START, type CustomerDetail, type CustomerInvoiceSort } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { BASE, invoiceName, invoiceState } from "@/lib/private-pay";
import { PaymentDialog } from "./dialogs";

export function invoiceColumns(t: StaffWords): Record<CustomerInvoiceSort, SortColumn<CustomerInvoiceSort>> {
  const w = t.office.customers;
  const pay = t.office.privatePay;
  return {
    invoice: { key: "invoice", label: pay.invoice, holds: "text" },
    issued: { key: "issued", label: pay.issued, holds: "date" },
    total: { key: "total", label: w.total, holds: "number" },
    owed: { key: "owed", label: w.owed, holds: "number" },
    state: { key: "state", label: w.state, holds: "status" },
  };
}

/** Issued has its own column from @3xl, and its own words on a phone; between them it is under the name. */
const MIDDLE = "@xl:hidden @3xl:table-cell";

/**
 * BILL-07, D-161: one customer's invoices. A row opens the invoice; its button finishes a draft or enters a payment.
 * short: the newest few on the record's first tab, with no sorting.
 */
export async function InvoicesTable({ cu, items, canBill, short = false }: { cu: CustomerDetail; items: CustomerDetail["invoices"]; canBill: boolean; short?: boolean }) {
  const { lang, t, f } = await getWords();
  const w = t.office.customers;
  const pay = t.office.privatePay;
  const col = invoiceColumns(t);
  const head = (key: CustomerInvoiceSort, className?: string) =>
    short ? <th scope="col" className={className}>{col[key].label}</th> : <SortHead column={col[key]} start={CUSTOMER_INVOICE_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.invoicesCaption(cu.name)}</caption>
        <thead>
          <tr>
            {head("invoice")}
            {head("issued", MIDDLE)}
            {head("total", "text-end")}
            {head("owed", "text-end")}
            {head("state")}
            {canBill && <th scope="col" className="w-px"><span className="sr-only">{t.office.billing.actions}</span></th>}
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <RowShown key={i.id} id={i.id}>
              <tr className="row-link-host">
                <th scope="row" className="w-1/3 max-w-56 font-normal @max-xl:max-w-none">
                  <span className="flex min-w-0 flex-col">
                    <Link href={`${BASE}/${i.id}`} className="row-link truncate font-semibold">{invoiceName(i, lang)}</Link>
                    {i.memo && <span className="truncate text-sm text-secondary">{i.memo}</span>}
                    <span className="hidden text-sm text-secondary @xl:block @3xl:hidden">{i.issuedOn ? f.dateShort(i.issuedOn) : pay.notIssued}</span>
                  </span>
                </th>
                <td data-label={pay.issued} className={`whitespace-nowrap ${MIDDLE}`}>{i.issuedOn ? f.dateShort(i.issuedOn) : <span className="text-secondary">{pay.notIssued}</span>}</td>
                <td data-label={w.total} className="text-end tabular-nums">{f.money(i.amountCents)}</td>
                <td data-label={w.owed} className="text-end tabular-nums">{i.owedCents ? <span className="font-semibold">{f.money(i.owedCents)}</span> : <span className="text-secondary">{w.none}</span>}</td>
                <td><StateLabel {...invoiceState(i, lang)} /></td>
                {canBill && (
                  <td className="w-px text-end">
                    {i.status === "draft" && <Link href={`${BASE}/${i.id}`} className="btn btn-sm row-link-over whitespace-nowrap">{pay.finishDraft}</Link>}
                    {i.owedCents > 0 && <PaymentDialog invoice={i} today={cu.today} onList />}
                  </td>
                )}
              </tr>
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
