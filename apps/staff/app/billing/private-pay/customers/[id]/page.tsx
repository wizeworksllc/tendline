import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Heading, MetadataItem, MetadataList, Table } from "@wizeworks/silicaui-react";
import { Receipt } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { dollars, formatDay, formatShortDay } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { BASE, invoiceName, invoiceState, rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { words } from "@/lib/words";
import { getCustomer } from "../../data";
import { ActiveButton, CustomerDialog, NewInvoiceDialog, RateDialog, RemoveRateButton } from "../../dialogs";

export const metadata: Metadata = { title: "Private-pay customer" };

/** BILL-07: one customer: who to bill, their rates by start date, and their invoices. */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can] = await Promise.all([params, rights()]);
  const { lang } = await getWords();
  const cu = await getCustomer(id);
  if (!cu) notFound();
  const cityLine = [cu.city, [cu.state, cu.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const rateState = (r: (typeof cu.allRates)[number]) => (r.current ? "In effect" : r.upcoming ? `Starts ${formatShortDay(r.effectiveFrom)}` : "Replaced");

  return (
    <article aria-labelledby="customer-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">Billing</Link></li>
        <li><Link href={BASE}>Private pay</Link></li>
        <li><Link href={`${BASE}/customers`}>Customers</Link></li>
        <li><span aria-current="page">{cu.name}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="customer-title">{cu.name}</h1>
            {!cu.active && <Badge variant="ghost">Inactive</Badge>}
          </div>
          <p className="text-secondary">
            Owes {dollars(cu.openCents)}
            {cu.overdueCents > 0 && <span className="font-semibold text-error"> · {dollars(cu.overdueCents)} overdue</span>}
          </p>
        </div>
        {can.billing && (
          <div className="flex flex-wrap gap-2.5">
            <ActiveButton customer={cu} />
            <CustomerDialog customer={cu} />
            {cu.active && cu.rates.length > 0 && <NewInvoiceDialog customers={[cu]} customerId={cu.id} />}
          </div>
        )}
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card>
          <CardBody>
            <MetadataList>
              <MetadataItem label="Contact">{cu.contactName ?? <span className="text-secondary">Not given</span>}</MetadataItem>
              <MetadataItem label="Invoice email">{cu.email ? <a href={`mailto:${cu.email}`} className="link link-hover break-all">{cu.email}</a> : <span className="text-warning">None. Invoices can't be emailed.</span>}</MetadataItem>
              <MetadataItem label="Phone">{cu.phone ? <a href={`tel:${cu.phone.replace(/[^\d+]/g, "")}`} className="link link-hover whitespace-nowrap">{cu.phone}</a> : <span className="text-secondary">Not given</span>}</MetadataItem>
              <MetadataItem label="Address">
                {cu.addressLine || cityLine ? (
                  <span className="flex flex-col">
                    {cu.addressLine && <span>{cu.addressLine}</span>}
                    {cityLine && <span>{cityLine}</span>}
                  </span>
                ) : (
                  <span className="text-secondary">Not given</span>
                )}
              </MetadataItem>
              <MetadataItem label="Days to pay">{cu.termsDays === 0 ? "Due on receipt" : `${cu.termsDays} days from the invoice date`}</MetadataItem>
            </MetadataList>
          </CardBody>
        </Card>

        <Card className="@container">
          <CardBody className="flex-row flex-wrap items-center justify-between gap-3 pb-0">
            <Heading level={2} size={5}>Rates</Heading>
            {can.billing && <RateDialog customerId={cu.id} today={cu.today} hasRates={cu.allRates.length > 0} />}
          </CardBody>
          {cu.allRates.length ? (
            <Table stack="lg" size="sm">
              <caption className="sr-only">Rates for {cu.name}, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">Service</th>
                  <th scope="col" className="text-end">Rate</th>
                  <th scope="col">Starts</th>
                  <th scope="col">Status</th>
                  {can.billing && <th scope="col"><span className="sr-only">Remove</span></th>}
                </tr>
              </thead>
              <tbody>
                {cu.allRates.map((r) => (
                  <tr key={r.id} className={r.current || r.upcoming ? undefined : "text-secondary"}>
                    <th scope="row" className="font-normal">{words.service[r.service]}</th>
                    <td data-label="Rate" className="text-end whitespace-nowrap tabular-nums">{rateText(r.rateCents, r.unit, lang)}</td>
                    <td data-label="Starts" className="whitespace-nowrap">{formatDay(r.effectiveFrom)}</td>
                    <td data-label="Status">{rateState(r)}</td>
                    {can.billing && <td className="text-end">{r.upcoming && <RemoveRateButton customerId={cu.id} rate={r} />}</td>}
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <CardBody>
              <p className="text-secondary">No rates yet. Add the rate for each service you bill this customer for. Lines on invoices use it.</p>
            </CardBody>
          )}
        </Card>
      </div>

      <Card className="@container">
        <CardBody className="gap-3 pb-0">
          <Heading level={2} size={5}>Invoices ({cu.invoices.length})</Heading>
        </CardBody>
        {cu.invoices.length ? (
          <Table stack="xl">
            <caption className="sr-only">Invoices for {cu.name}</caption>
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col" className="hidden @2xl:table-cell">Date</th>
                <th scope="col" className="text-end">Amount</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {cu.invoices.map((i) => {
                const s = invoiceState(i, lang);
                return (
                  <tr key={i.id}>
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={`${BASE}/${i.id}`} className="link link-hover font-semibold">{invoiceName(i, lang)}</Link>
                        {i.memo && <span className="text-sm text-secondary">{i.memo}</span>}
                      </span>
                    </th>
                    <td data-label="Date" className="hidden whitespace-nowrap @2xl:table-cell">{i.issuedOn ? formatShortDay(i.issuedOn) : "Not issued"}</td>
                    <td data-label="Amount" className="text-end tabular-nums">{dollars(i.amountCents)}</td>
                    <td data-label="Status"><StateLabel text={s.text} tone={s.tone} /></td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState size="sm" icon={<Receipt aria-hidden />} title="No invoices yet" description={cu.rates.length ? "Start one with New invoice." : "Add a rate, then start an invoice."} />
          </CardBody>
        )}
      </Card>
    </article>
  );
}
