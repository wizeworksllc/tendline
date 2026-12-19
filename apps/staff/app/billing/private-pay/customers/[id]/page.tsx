import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { Receipt } from "@tendline/ui/icons";
import { Definitions } from "@/components/definitions";
import { PlacePeople } from "@/components/place-people/place-people";
import { StateLabel } from "@/components/state-label";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { BASE, invoiceName, invoiceState, rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getCustomer } from "../../data";
import { CustomerDialog, CustomerMore, NewInvoiceDialog, RateDialog, RemoveRateButton } from "../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.customers.oneTitle };
}

/** BILL-07: one customer: who to bill, their rates by start date, and their invoices. */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can] = await Promise.all([params, rights()]);
  const { lang, t, terms, f } = await getWords();
  const w = t.office.customers;
  const cu = await getCustomer(id);
  if (!cu) notFound();
  const cityLine = [cu.city, [cu.state, cu.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  // D-62: every status is a badge; the start date has its own column.
  const rateState = (r: (typeof cu.allRates)[number]) =>
    r.current ? <StateLabel text={w.inEffect} tone="ok" /> : r.upcoming ? <StateLabel text={w.upcoming} tone="waiting" /> : <StateLabel text={w.replaced} tone="muted" />;

  return (
    <article aria-labelledby="customer-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><Link href={BASE}>{t.office.privatePay.title}</Link></li>
        <li><Link href={`${BASE}/customers`}>{w.title}</Link></li>
        <li><span aria-current="page">{cu.name}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="customer-title">{cu.name}</h1>
            {!cu.active && <Badge color="neutral" variant="soft">{w.inactive}</Badge>}
          </div>
          <p className="text-secondary">
            {w.owes(dollars(cu.openCents))}
            {cu.overdueCents > 0 && <span className="font-semibold text-error">{w.overdueAmount(dollars(cu.overdueCents))}</span>}
          </p>
        </div>
        {can.billing && (
          <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
            <CustomerDialog customer={cu} />
            {cu.active && cu.rates.length > 0 && <NewInvoiceDialog customers={[cu]} customerId={cu.id} />}
            <CustomerMore customer={cu} />
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Definitions
          rows={[
            [w.contact, cu.contactName ?? <span className="text-secondary">{w.notGiven}</span>],
            [w.invoiceEmail, cu.email ? <a href={`mailto:${cu.email}`} className="link link-hover break-all">{cu.email}</a> : <span className="text-warning">{w.noEmail}</span>],
            [w.phone, cu.phone ? <a href={`tel:${cu.phone.replace(/[^\d+]/g, "")}`} className="link link-hover whitespace-nowrap">{cu.phone}</a> : <span className="text-secondary">{w.notGiven}</span>],
            [
              w.address,
              cu.addressLine || cityLine ? (
                <span className="flex flex-col">
                  {cu.addressLine && <span>{cu.addressLine}</span>}
                  {cityLine && <span>{cityLine}</span>}
                </span>
              ) : (
                <span className="text-secondary">{w.notGiven}</span>
              ),
            ],
            [w.daysToPay, cu.termsDays === 0 ? w.dueOnReceipt : w.daysFrom(cu.termsDays)],
          ]}
        />

        <Card className="card-table @container">
          <CardBody className="flex-row flex-wrap items-center justify-between gap-3 pb-0">
            <Heading level={2} size={5}>{w.rates}</Heading>
            {can.billing && <RateDialog customerId={cu.id} today={cu.today} hasRates={cu.allRates.length > 0} />}
          </CardBody>
          {cu.allRates.length ? (
            <Table size="sm" stack="xl">
              <caption className="sr-only">{w.ratesCaption(cu.name)}</caption>
              <thead>
                <tr>
                  <th scope="col">{w.service}</th>
                  <th scope="col" className="text-end">{w.rate}</th>
                  <th scope="col">{w.starts}</th>
                  <th scope="col">{w.status}</th>
                  {can.billing && <th scope="col"><span className="sr-only">{t.common.remove}</span></th>}
                </tr>
              </thead>
              <tbody>
                {cu.allRates.map((r) => (
                  <tr key={r.id} className={r.current || r.upcoming ? undefined : "text-secondary"}>
                    <th scope="row" className="font-normal">{terms.service[r.service]}</th>
                    <td data-label={w.rate} className="text-end whitespace-nowrap tabular-nums">{rateText(r.rateCents, r.unit, lang)}</td>
                    <td data-label={w.starts} className="whitespace-nowrap">{f.date(r.effectiveFrom)}</td>
                    <td data-label={w.status}>{rateState(r)}</td>
                    {can.billing && <td className="text-end">{r.upcoming && <RemoveRateButton customerId={cu.id} rate={r} />}</td>}
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <CardBody>
              <p className="text-secondary">{w.noRatesText}</p>
            </CardBody>
          )}
        </Card>
      </div>

      <Card className="card-table @container">
        <CardBody className="gap-3 pb-0">
          <Heading level={2} size={5}>{w.invoices(cu.invoices.length)}</Heading>
        </CardBody>
        {cu.invoices.length ? (
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.invoicesCaption(cu.name)}</caption>
            <thead>
              <tr>
                <th scope="col">{t.office.privatePay.invoice}</th>
                <th scope="col" className="hidden @2xl:table-cell">{t.office.privatePay.date}</th>
                <th scope="col" className="hidden text-end @xl:table-cell">{t.office.billing.amount}</th>
                <th scope="col" className="hidden @xl:table-cell">{w.status}</th>
              </tr>
            </thead>
            <tbody>
              {cu.invoices.map((i) => {
                const s = invoiceState(i, lang);
                return (
                  <tr key={i.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        {/* A phone: the badge beside the name, and the date and amount on the muted line under it. */}
                        <span className="flex min-w-0 items-center justify-between gap-2">
                          <Link href={`${BASE}/${i.id}`} className="link link-hover font-semibold row-link">{invoiceName(i, lang)}</Link>
                          <span className="flex-none @xl:hidden"><StateLabel {...s} /></span>
                        </span>
                        <span className="text-sm text-secondary tabular-nums @xl:hidden">
                          {[i.issuedOn ? f.dateShort(i.issuedOn) : t.office.privatePay.notIssued, dollars(i.amountCents)].join(" · ")}
                        </span>
                        {i.memo && <span className="text-sm text-secondary">{i.memo}</span>}
                      </span>
                    </th>
                    <td data-label={t.office.privatePay.date} className="hidden whitespace-nowrap @2xl:table-cell">{i.issuedOn ? f.dateShort(i.issuedOn) : t.office.privatePay.notIssued}</td>
                    <td className="hidden text-end tabular-nums @xl:table-cell">{dollars(i.amountCents)}</td>
                    <td className="hidden @xl:table-cell"><StateLabel {...s} /></td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState size="sm" icon={<Receipt aria-hidden />} title={w.noInvoices} description={cu.rates.length ? w.startOne : w.rateThenInvoice} />
          </CardBody>
        )}
      </Card>

      {can.placeAssignments && <PlacePeople kind="customer" id={cu.id} name={cu.name} path={`${BASE}/customers/${cu.id}`} active={cu.active} />}
    </article>
  );
}
