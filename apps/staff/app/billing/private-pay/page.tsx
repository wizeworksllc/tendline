import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import { StatStrip } from "@tendline/ui/stat-strip";
import { PRIVATE_INVOICE_VIEWS } from "@tendline/contracts";
import { Building2, Receipt } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { BASE, invoiceName, invoiceState } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getPrivatePay } from "./data";
import { NewInvoiceDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.privatePay.title };
}

/** BILL-07: private-pay invoices by state, what is owed, and a way to start the next one. */
export default async function PrivatePayPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can] = await Promise.all([searchParams, rights()]);
  const { lang, t, terms, f } = await getWords();
  const w = t.office.privatePay;
  const p = await getPrivatePay(raw.view);
  const overdue = p.view === "open" ? p.invoices.filter((i) => i.overdue).length : 0;
  const total = p.counts.open + p.counts.paid + p.counts.void;
  const href = (v: string) => (v === "open" ? BASE : `${BASE}?view=${v}`);

  const actions = (
    <>
      <Link href={`${BASE}/customers`} className="btn">
        <Building2 aria-hidden />
        {w.customers}
      </Link>
      {can.billing && p.customers.length > 0 && <NewInvoiceDialog customers={p.customers} />}
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
      <PageHeader title={w.title} description={w.text} actions={actions} />

      {total > 0 && (
        <StatStrip>
          <Stat>
            <StatTitle>{w.awaiting}</StatTitle>
            <StatValue className="tabular-nums">{dollars(p.openCents)}</StatValue>
            <StatDesc>{w.awaitingText}</StatDesc>
          </Stat>
          <Stat>
            <StatTitle>{w.overdue}</StatTitle>
            <StatValue className={`tabular-nums ${p.overdueCents ? "text-error" : ""}`}>{dollars(p.overdueCents)}</StatValue>
            <StatDesc>{p.overdueCents ? w.pastDue : w.nothingPastDue}</StatDesc>
          </Stat>
          <Stat>
            <StatTitle>{w.drafts}</StatTitle>
            <StatValue className="tabular-nums">{p.drafts}</StatValue>
            <StatDesc>{p.drafts ? w.notIssuedYet : w.noneToFinish}</StatDesc>
          </Stat>
        </StatStrip>
      )}

      {total > 0 ? (
        <>
          <StatusTabs
            label={w.invoices}
            tabs={PRIVATE_INVOICE_VIEWS.map((v) => ({ label: terms.privateInvoiceView[v], href: href(v), count: p.counts[v], current: v === p.view }))}
          />
          {p.invoices.length ? (
            <Card className="@container">
              <Table size="sm" stack="xl">
                <caption className="sr-only">{w.caption(terms.privateInvoiceView[p.view], overdue)}</caption>
                <thead>
                  <tr>
                    <th scope="col">{w.invoice}</th>
                    <th scope="col" className="hidden @xl:table-cell">{w.customer}</th>
                    <th scope="col" className="hidden @3xl:table-cell">{w.date}</th>
                    <th scope="col" className="hidden text-end @xl:table-cell">{t.office.billing.amount}</th>
                    <th scope="col" className="hidden @xl:table-cell">{t.office.billing.status}</th>
                    <th scope="col"><span className="sr-only">{t.office.billing.actions}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {p.invoices.map((i) => {
                    const s = invoiceState(i, lang);
                    return (
                      <tr key={i.id} className="row-link-host">
                        <th scope="row" className="font-normal">
                          <span className="flex flex-col gap-0.5">
                            {/* A phone: the badge beside the name, and the customer and amount on the muted line under it. */}
                            <span className="flex min-w-0 items-center justify-between gap-2">
                              <Link href={`${BASE}/${i.id}`} className="link link-hover font-semibold row-link">{invoiceName(i, lang)}</Link>
                              <span className="flex-none @xl:hidden"><StateLabel {...s} /></span>
                            </span>
                            <span className="text-sm text-secondary @xl:hidden">
                              <Link href={`${BASE}/customers/${i.customer.id}`} className="link link-hover row-link-over">{i.customer.name}</Link>
                              {" · "}
                              <span className="tabular-nums">{dollars(i.amountCents)}</span>
                            </span>
                            {i.memo && <span className="text-sm text-secondary">{i.memo}</span>}
                          </span>
                        </th>
                        <td className="hidden @xl:table-cell">
                          <Link href={`${BASE}/customers/${i.customer.id}`} className="link link-hover row-link-over">{i.customer.name}</Link>
                        </td>
                        <td data-label={w.date} className="hidden whitespace-nowrap @3xl:table-cell">{i.issuedOn ? f.dateShort(i.issuedOn) : w.notIssued}</td>
                        <td className="hidden text-end tabular-nums @xl:table-cell">{dollars(i.amountCents)}</td>
                        <td className="hidden @xl:table-cell"><StateLabel {...s} /></td>
                        {/* D-64: the row opens the invoice; a draft to finish or a payment to record keeps its action, on top of the row. */}
                        <td className="text-end">
                          {can.billing && (i.status === "draft" || i.owedCents > 0) && (
                            <Link href={`${BASE}/${i.id}`} className="btn btn-sm row-link-over whitespace-nowrap">
                              {i.status === "draft" ? w.finishDraft : w.recordPayment}
                            </Link>
                          )}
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
                <p className="text-secondary">{terms.privateInvoiceViewEmpty[p.view]}</p>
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
                title={w.emptyTitle}
                description={w.emptyText}
                actions={can.billing && <NewInvoiceDialog customers={p.customers} />}
              />
            ) : (
              <EmptyState
                icon={<Building2 aria-hidden />}
                title={w.firstTitle}
                description={w.firstText}
                actions={<Link href={`${BASE}/customers`} className="btn btn-primary">{w.goCustomers}</Link>}
              />
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
