import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardBody, EmptyState, MetadataItem, MetadataList, Stat, StatDesc, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import { PRIVATE_PAY_SERVICES, type CustomerDetail } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { Receipt } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { PlacePeopleCard } from "@/components/place-people/place-people";
import { RecentLogs, SHORT_ROWS } from "@/components/record-lists/record-lists";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { InvoicesTable } from "../../../customer-invoices";
import { customerPage, customerTab } from "../../../customers";
import { getCustomer } from "../../../data";
import { RateDialog, RemoveRateButton } from "../../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.customers.oneTitle };
}

/**
 * BILL-07 (D-110, D-131, D-161): one customer's first tab: the money, then the newest invoices, its rates and the
 * newest service logs of the people it pays for, beside who to bill and the places.
 */
export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ all?: string }> }) {
  const [{ id }, { all }, can] = await Promise.all([params, searchParams, rights()]);
  // D-161: the address the whole list had before it got a tab.
  if (all === "invoices") redirect(customerTab(id, "invoices"));
  const cu = await getCustomer(id);
  if (!cu) notFound();
  return (
      <RecordColumns
        main={
          <>
            <Numbers cu={cu} />
            <Invoices cu={cu} canBill={can.billing} />
            <Rates cu={cu} canBill={can.billing} />
            {can.see.visits && <RecentLogs scope={{ of: "customer", id: cu.id }} allHref={customerTab(cu.id, "service-logs")} />}
          </>
        }
        side={
          <>
            <Details cu={cu} canBill={can.billing} />
            <PaysFor cu={cu} />
            {can.placeAssignments && <PlacePeopleCard kind="customer" id={cu.id} name={cu.name} path={customerPage(cu.id)} active={cu.active} />}
          </>
        }
      />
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

/** The newest invoices; drafts first. */
async function Invoices({ cu, canBill }: { cu: CustomerDetail; canBill: boolean }) {
  const { lang, t } = await getWords();
  const w = t.office.customers;
  const newest = [...cu.invoices].sort((a, b) => (b.issuedOn ?? "9999").localeCompare(a.issuedOn ?? "9999")).slice(0, SHORT_ROWS);
  return (
    <RecordSection id="customer-invoices" title={t.office.records.tab.invoices} card={false} all={newest.length ? { href: customerTab(cu.id, "invoices"), label: listPageWords(lang).record.seeAll(cu.invoices.length) } : null}>
      {newest.length ? (
        <InvoicesTable short cu={cu} items={newest} canBill={canBill} />
      ) : (
        <Card>
          <CardBody>
            <EmptyState size="sm" icon={<Receipt aria-hidden />} title={w.noInvoices} description={cu.rates.length ? w.startOne : w.rateThenInvoice} />
          </CardBody>
        </Card>
      )}
    </RecordSection>
  );
}

/** One row per service: today's rate, one that starts later, and the ones before it. */
async function Rates({ cu, canBill }: { cu: CustomerDetail; canBill: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.customers;
  const services = PRIVATE_PAY_SERVICES.filter((s) => cu.allRates.some((r) => r.service === s));
  return (
    <RecordSection id="customer-rates" title={w.rates} action={canBill && <RateDialog customerId={cu.id} today={cu.today} hasRates={cu.hasRates} />}>
      <CardBody className="gap-3">
        {services.length > 0 && <p className="text-sm text-secondary">{w.ratesText}</p>}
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
    </RecordSection>
  );
}

async function Details({ cu, canBill }: { cu: CustomerDetail; canBill: boolean }) {
  const { t } = await getWords();
  const w = t.office.customers;
  const cityLine = [cu.city, [cu.state, cu.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const none = <span className="text-secondary">{w.notGiven}</span>;
  return (
    <RecordSection
      id="customer-details"
      title={w.details}
      action={
        canBill && (
          <Link href={`${customerPage(cu.id)}/edit`} className="btn btn-sm max-sm:min-h-11" aria-label={t.office.ppDialog.editDetails}>
            {t.office.ppDialog.edit}
          </Link>
        )
      }
    >
      <CardBody>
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
    </RecordSection>
  );
}

/** VISIT-10: the places whose sessions this customer is billed for. */
async function PaysFor({ cu }: { cu: CustomerDetail }) {
  const { t, terms } = await getWords();
  const w = t.office.customers;
  return (
    <RecordSection id="customer-places" title={w.paysFor}>
      <CardBody className="gap-3">
        {cu.places.length ? (
          <ul className="flex flex-col">
            {cu.places.map((p) => (
              <li key={p.id} className="row-link-host flex flex-col gap-0.5 border-t border-base-200 py-3 first:border-t-0 first:pt-0 last:pb-0">
                <Link href={`/community-partners/${p.id}`} className="link link-hover self-start font-semibold row-link">{p.name}</Link>
                <span className="text-sm text-secondary">{terms.facilityType[p.type]} · {w.individuals(p.clients)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-secondary">{w.paysForNone}</p>
        )}
      </CardBody>
    </RecordSection>
  );
}
