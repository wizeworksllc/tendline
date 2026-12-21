import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Heading, MetadataItem, MetadataList, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import { PRIVATE_PAY_SERVICES, type CustomerDetail } from "@tendline/contracts";
import { Receipt } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ActList } from "@/components/act-list";
import { PlacePeopleCard } from "@/components/place-people/place-people";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { BASE, invoiceName, invoiceState, rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { billSessions } from "../../actions";
import { customerPage, customerTodo } from "../../customers";
import { getCustomer } from "../../data";
import { CustomerDialog, CustomerMore, NewInvoiceDialog, PaymentDialog, RateDialog, RemoveRateButton } from "../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.customers.oneTitle };
}

/**
 * BILL-07 (D-110): one customer: what to do next, the money, then their
 * invoices and rates, beside who to bill and the places they pay for.
 */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can] = await Promise.all([params, rights()]);
  const { lang, t, f } = await getWords();
  const w = t.office.customers;
  const cu = await getCustomer(id);
  if (!cu) notFound();
  const u = cu.unbilled;
  const bill = can.billing ? billSessions.bind(null, cu.id, u?.draftId ?? null, u?.sessionIds ?? []) : null;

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
            {cu.overdueCents ? (
              <>
                {w.owes(f.money(cu.openCents))}
                <span className="font-semibold text-error">{w.overdueAmount(f.money(cu.overdueCents))}</span>
              </>
            ) : cu.dueOn ? (
              w.owesBy(f.money(cu.openCents), f.date(cu.dueOn))
            ) : (
              w.owesNothing
            )}
          </p>
        </div>
        {can.billing && (
          <div className="flex gap-2.5 max-sm:w-full max-sm:*:first:flex-1">
            {cu.active && cu.rates.length > 0 && <NewInvoiceDialog customers={[cu]} customerId={cu.id} />}
            <CustomerMore customer={cu} />
          </div>
        )}
      </header>

      <ActList title={t.office.billing.home.todo.title} lines={customerTodo(cu, bill, lang)} />
      <Numbers cu={cu} />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Invoices cu={cu} canBill={can.billing} />
          <Rates cu={cu} canBill={can.billing} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Details cu={cu} canBill={can.billing} />
          <PaysFor cu={cu} />
          {can.placeAssignments && <PlacePeopleCard kind="customer" id={cu.id} name={cu.name} path={customerPage(cu.id)} active={cu.active} />}
        </div>
      </div>
    </article>
  );
}

async function Numbers({ cu }: { cu: CustomerDetail }) {
  const { t, f } = await getWords();
  const w = t.office.customers;
  const pay = t.office.privatePay;
  const count = t.office.billing.home.invoices;
  const owed = cu.invoices.filter((i) => i.owedCents > 0);
  const late = owed.filter((i) => i.overdue);
  return (
    <StatStrip label={w.money}>
      <Stat>
        <StatTitle>{pay.notBilled}</StatTitle>
        <StatValue className="tabular-nums">{f.money(cu.unbilled?.amountCents ?? 0)}</StatValue>
        <StatDesc>{pay.sessions(cu.unbilled?.sessionIds.length ?? 0)}</StatDesc>
      </Stat>
      <Stat>
        <StatTitle>{pay.waiting}</StatTitle>
        <StatValue className="tabular-nums">{f.money(cu.openCents)}</StatValue>
        <StatDesc>{count(owed.length)}</StatDesc>
      </Stat>
      <Stat>
        <StatTitle>{pay.overdue}</StatTitle>
        <StatValue className={`tabular-nums ${cu.overdueCents ? "text-error" : ""}`}>{f.money(cu.overdueCents)}</StatValue>
        <StatDesc>{late.length ? count(late.length) : pay.nothingPastDue}</StatDesc>
      </Stat>
      <Stat>
        <StatTitle>{w.usuallyPays}</StatTitle>
        <StatValue>{cu.usualDaysToPay === null ? w.notYet : w.days(cu.usualDaysToPay)}</StatValue>
        <StatDesc>{cu.usualDaysToPay === null ? w.nonePaid : w.allowed(cu.termsDays)}</StatDesc>
      </Stat>
    </StatStrip>
  );
}

async function Invoices({ cu, canBill }: { cu: CustomerDetail; canBill: boolean }) {
  const { lang, t, f } = await getWords();
  const w = t.office.customers;
  const pay = t.office.privatePay;
  return (
    <Card className="card-table @container">
      <CardBody className="gap-3 pb-0">
        <Heading level={2} size={5}>{w.invoices(cu.invoices.length)}</Heading>
      </CardBody>
      {cu.invoices.length ? (
        <Table size="sm" stack="xl">
          <caption className="sr-only">{w.invoicesCaption(cu.name)}</caption>
          <thead>
            <tr>
              <th scope="col">{pay.invoice}</th>
              <th scope="col" className="hidden @2xl:table-cell">{pay.issued}</th>
              <th scope="col" className="hidden text-end @2xl:table-cell">{w.total}</th>
              <th scope="col" className="hidden text-end @xl:table-cell">{w.owed}</th>
              <th scope="col" className="hidden @xl:table-cell">{w.state}</th>
              {canBill && <th scope="col"><span className="sr-only">{t.office.billing.actions}</span></th>}
            </tr>
          </thead>
          <tbody>
            {cu.invoices.map((i) => {
              const s = invoiceState(i, lang);
              const issued = i.issuedOn ? f.dateShort(i.issuedOn) : pay.notIssued;
              return (
                <tr key={i.id} className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      {/* A phone: the badge beside the name, and the date and amount on the muted line under it. */}
                      <span className="flex min-w-0 items-center justify-between gap-2">
                        <Link href={`${BASE}/${i.id}`} className="link link-hover font-semibold row-link">{invoiceName(i, lang)}</Link>
                        <span className="flex-none @xl:hidden"><StateLabel {...s} /></span>
                      </span>
                      <span className="text-sm text-secondary tabular-nums @2xl:hidden">{issued} · {f.money(i.amountCents)}</span>
                      {i.memo && <span className="text-sm text-secondary">{i.memo}</span>}
                    </span>
                  </th>
                  <td className="hidden whitespace-nowrap @2xl:table-cell">{issued}</td>
                  <td className="hidden text-end tabular-nums @2xl:table-cell">{f.money(i.amountCents)}</td>
                  <td className="hidden text-end tabular-nums @xl:table-cell">
                    {i.owedCents ? <span className="font-semibold">{f.money(i.owedCents)}</span> : i.status === "draft" ? null : <span className="text-secondary">{w.none}</span>}
                  </td>
                  <td className="hidden @xl:table-cell"><StateLabel {...s} /></td>
                  {canBill && (
                    <td className="text-end">
                      {i.status === "draft" && <Link href={`${BASE}/${i.id}`} className="btn btn-sm row-link-over whitespace-nowrap">{pay.finishDraft}</Link>}
                      {i.owedCents > 0 && <PaymentDialog invoice={i} today={cu.today} onList />}
                    </td>
                  )}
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
  );
}

/** One row per service: today's rate, one that starts later, and the ones before it. */
async function Rates({ cu, canBill }: { cu: CustomerDetail; canBill: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.customers;
  const services = PRIVATE_PAY_SERVICES.filter((s) => cu.allRates.some((r) => r.service === s));
  return (
    <Card>
      <CardBody className="gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <Heading level={2} size={5}>{w.rates}</Heading>
            {services.length > 0 && <p className="text-sm text-secondary">{w.ratesText}</p>}
          </div>
          {canBill && <RateDialog customerId={cu.id} today={cu.today} hasRates={cu.hasRates} />}
        </div>
        {services.length ? (
          <ul className="flex flex-col">
            {services.map((s) => {
              const of = cu.allRates.filter((r) => r.service === s);
              const now = of.find((r) => r.current);
              return (
                <li key={s} className="flex flex-col gap-2.5 border-t border-base-200 py-3 last:pb-0">
                  <div className="flex items-center justify-between gap-4">
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-semibold">{terms.service[s]}</span>
                      {now && <span className="text-sm text-secondary">{w.since(f.date(now.effectiveFrom))}</span>}
                    </span>
                    {now ? <span className="font-semibold whitespace-nowrap tabular-nums">{rateText(now.rateCents, now.unit, lang)}</span> : <span className="text-secondary">{w.noRateToday}</span>}
                  </div>
                  {of.filter((r) => r.upcoming).map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                        <StateLabel tone="waiting" text={w.upcoming} />
                        <span>
                          <span className="font-semibold tabular-nums">{rateText(r.rateCents, r.unit, lang)}</span> {w.startsOn(f.date(r.effectiveFrom))}
                        </span>
                      </span>
                      {canBill && <RemoveRateButton customerId={cu.id} rate={r} />}
                    </div>
                  ))}
                  {of.filter((r) => !r.current && !r.upcoming).map((r) => (
                    <span key={r.id} className="text-sm text-secondary">{w.before(rateText(r.rateCents, r.unit, lang), f.date(r.effectiveFrom))}</span>
                  ))}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-secondary">{w.noRatesText}</p>
        )}
      </CardBody>
    </Card>
  );
}

async function Details({ cu, canBill }: { cu: CustomerDetail; canBill: boolean }) {
  const { t } = await getWords();
  const w = t.office.customers;
  const cityLine = [cu.city, [cu.state, cu.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const none = <span className="text-secondary">{w.notGiven}</span>;
  return (
    <Card>
      <CardBody className="gap-3">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={5}>{w.details}</Heading>
          {canBill && <CustomerDialog customer={cu} />}
        </div>
        <MetadataList layout="stack">
          <MetadataItem label={w.contact}>{cu.contactName ?? none}</MetadataItem>
          <MetadataItem label={w.invoiceEmail}>
            {cu.email ? <a href={`mailto:${cu.email}`} className="link link-hover break-all">{cu.email}</a> : <span className="text-warning">{w.noEmail}</span>}
          </MetadataItem>
          <MetadataItem label={w.phone}>
            {cu.phone ? <a href={`tel:${cu.phone.replace(/[^\d+]/g, "")}`} className="link link-hover whitespace-nowrap">{cu.phone}</a> : none}
          </MetadataItem>
          <MetadataItem label={w.address}>
            {cu.addressLine || cityLine ? (
              <span className="flex flex-col">
                {cu.addressLine && <span>{cu.addressLine}</span>}
                {cityLine && <span>{cityLine}</span>}
              </span>
            ) : (
              none
            )}
          </MetadataItem>
          <MetadataItem label={w.daysToPay}>{cu.termsDays === 0 ? w.dueOnReceipt : w.daysFrom(cu.termsDays)}</MetadataItem>
        </MetadataList>
      </CardBody>
    </Card>
  );
}

/** VISIT-10: the places whose sessions this customer is billed for. */
async function PaysFor({ cu }: { cu: CustomerDetail }) {
  const { t, terms } = await getWords();
  const w = t.office.customers;
  return (
    <Card>
      <CardBody className="gap-3">
        <Heading level={2} size={5}>{w.paysFor}</Heading>
        {cu.places.length ? (
          <ul className="flex flex-col">
            {cu.places.map((p) => (
              <li key={p.id} className="row-link-host flex flex-col gap-0.5 border-t border-base-200 py-3 last:pb-0">
                <Link href={`/community-partners/${p.id}`} className="link link-hover self-start font-semibold row-link">{p.name}</Link>
                <span className="text-sm text-secondary">{terms.facilityType[p.type]} · {w.individuals(p.clients)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-secondary">{w.paysForNone}</p>
        )}
      </CardBody>
    </Card>
  );
}
