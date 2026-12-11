import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import { PRIVATE_INVOICE_VIEWS } from "@tendline/contracts";
import { Building2, Receipt } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { dollars, formatShortDay } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { BASE, invoiceName, invoiceState } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { words } from "@/lib/words";
import { getPrivatePay } from "./data";
import { NewInvoiceDialog } from "./dialogs";

export const metadata: Metadata = { title: "Private pay" };

/** BILL-07: private-pay invoices by state, what is owed, and a way to start the next one. */
export default async function PrivatePayPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can] = await Promise.all([searchParams, rights()]);
  const { lang } = await getWords();
  const p = await getPrivatePay(raw.view);
  const overdue = p.view === "open" ? p.invoices.filter((i) => i.overdue).length : 0;
  const total = p.counts.open + p.counts.paid + p.counts.void;
  const href = (v: string) => (v === "open" ? BASE : `${BASE}?view=${v}`);

  const actions = (
    <>
      <Link href={`${BASE}/customers`} className="btn">
        <Building2 aria-hidden />
        Customers
      </Link>
      {can.billing && p.customers.length > 0 && <NewInvoiceDialog customers={p.customers} />}
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">Billing</Link></li>
        <li><span aria-current="page">Private pay</span></li>
      </Breadcrumb>
      <PageHeader title="Private pay" description="Invoices for facility consulting and training, billed to each customer at their own rates." actions={actions} />

      {total > 0 && (
        <Stats className="grid w-full auto-cols-fr sm:grid-flow-col max-sm:stats-vertical">
          <Stat>
            <StatTitle>Awaiting payment</StatTitle>
            <StatValue className="tabular-nums">{dollars(p.openCents)}</StatValue>
            <StatDesc>Issued, not paid yet</StatDesc>
          </Stat>
          <Stat>
            <StatTitle>Overdue</StatTitle>
            <StatValue className={`tabular-nums ${p.overdueCents ? "text-error" : ""}`}>{dollars(p.overdueCents)}</StatValue>
            <StatDesc>{p.overdueCents ? "Past the due date" : "Nothing past due"}</StatDesc>
          </Stat>
          <Stat>
            <StatTitle>Drafts</StatTitle>
            <StatValue className="tabular-nums">{p.drafts}</StatValue>
            <StatDesc>{p.drafts ? "Not issued yet" : "None to finish"}</StatDesc>
          </Stat>
        </Stats>
      )}

      {total > 0 ? (
        <>
          <StatusTabs
            label="Invoices"
            tabs={PRIVATE_INVOICE_VIEWS.map((v) => ({ label: words.privateInvoiceView[v], href: href(v), count: p.counts[v], current: v === p.view }))}
          />
          {p.invoices.length ? (
            <Card className="@container">
              <Table stack="xl">
                <caption className="sr-only">{words.privateInvoiceView[p.view]} invoices{overdue ? `, ${overdue} overdue` : ""}</caption>
                <thead>
                  <tr>
                    <th scope="col">Invoice</th>
                    <th scope="col">Customer</th>
                    <th scope="col" className="hidden @3xl:table-cell">Date</th>
                    <th scope="col" className="text-end">Amount</th>
                    <th scope="col">Status</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {p.invoices.map((i) => {
                    const s = invoiceState(i, lang);
                    return (
                      <tr key={i.id}>
                        <th scope="row" className="font-normal">
                          <span className="flex flex-col gap-0.5">
                            <Link href={`${BASE}/${i.id}`} className="link link-hover font-semibold">{invoiceName(i, lang)}</Link>
                            {i.memo && <span className="text-sm text-secondary">{i.memo}</span>}
                          </span>
                        </th>
                        <td data-label="Customer">
                          <Link href={`${BASE}/customers/${i.customer.id}`} className="link link-hover">{i.customer.name}</Link>
                        </td>
                        <td data-label="Date" className="hidden whitespace-nowrap @3xl:table-cell">{i.issuedOn ? formatShortDay(i.issuedOn) : "Not issued"}</td>
                        <td data-label="Amount" className="text-end tabular-nums">{dollars(i.amountCents)}</td>
                        <td data-label="Status"><StateLabel text={s.text} tone={s.tone} /></td>
                        <td className="text-end">
                          <Link href={`${BASE}/${i.id}`} className="link link-primary text-sm font-semibold whitespace-nowrap">
                            {i.status === "draft" && can.billing ? "Finish draft" : i.status === "issued" && can.billing ? "Record payment" : "View"}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <p className="text-secondary">{words.privateInvoiceViewEmpty[p.view]}</p>
              </CardBody>
            </Card>
          )}
        </>
      ) : (
        <Card>
          <CardBody>
            {p.customers.length ? (
              <EmptyState
                icon={<Receipt aria-hidden />}
                title="No invoices yet"
                description="Start a draft for a customer, add the work done, then issue it. It is emailed as a PDF if you like."
                actions={can.billing && <NewInvoiceDialog customers={p.customers} />}
              />
            ) : (
              <EmptyState
                icon={<Building2 aria-hidden />}
                title="Add a customer first"
                description="A customer is a facility or agency that pays for consulting or training itself. Each one has its own rates."
                actions={<Link href={`${BASE}/customers`} className="btn btn-primary">Go to customers</Link>}
              />
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
