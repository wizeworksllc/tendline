import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardBody, EmptyState, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { CenterPage } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { ExternalLink, Phone, ShieldAlert } from "@tendline/ui/icons";
import { ListTiles } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { PlacePeopleCard } from "@/components/place-people/place-people";
import { RecentLogs, RecentNotes, SHORT_ROWS } from "@/components/record-lists/record-lists";
import { RecentPeople } from "@/components/record-people/record-people";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { tileDollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerAuthorizations, centerForm, centerPage, centerTab, monthCents, shortOf } from "../../centers";
import { getCenterPage } from "../../data";
import { CheckLayoutLink, CoordinatorsRow, InvoicingDialog, LayoutDialog } from "../../dialogs";
import { InvoicesTable, ServicesTable } from "../../record-tables";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ all?: string }>;
}

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.center };
}

/**
 * PLAT-07, BILL-01 (D-114, D-161): one Regional Center's first tab: its numbers, then the newest three individuals,
 * service logs, notes, services and invoices, each with the way to its own tab, beside who to call, how it bills and
 * who is assigned.
 */
export default async function RegionalCenterPage({ params, searchParams }: Props) {
  const [{ id }, { all }, can] = await Promise.all([params, searchParams, rights()]);
  // D-161: the address the whole list had before it got a tab.
  if (all === "services") redirect(centerTab(id, "services"));
  const c = await getCenterPage(id);
  if (!c) notFound();
  const { lang } = await getWords();
  const last = c.months[1]!.month;
  const scope = { of: "center", id: c.id } as const;
  return (
    <>
      {can.settings && <LayoutDialog center={c} month={monthShort(last, lang)} sheet={`/billing/${c.id}?month=${last}`} />}
      <RecordColumns
        main={
          <>
            <Numbers c={c} authorizations={can.see.authorizations} />
            <RecentPeople scope={scope} allHref={centerTab(c.id, "individuals")} />
            {can.see.visits && <RecentLogs scope={scope} allHref={centerTab(c.id, "service-logs")} />}
            {can.see.notes && <RecentNotes scope={scope} allHref={centerTab(c.id, "notes")} />}
            <Services c={c} canEdit={can.settings} />
            <Invoices c={c} />
          </>
        }
        side={
          <>
            <WhoToCall c={c} canEdit={can.settings} />
            <HowItBills c={c} canEdit={can.settings} />
            {can.placeAssignments && <PlacePeopleCard kind="center" id={c.id} name={shortOf(c)} path={centerPage(c.id)} active={c.active} />}
          </>
        }
      />
    </>
  );
}

/** Its individuals, the authorizations that end soon and the month so far. Each opens what it counts. */
async function Numbers({ c, authorizations }: { c: CenterPage; authorizations: boolean }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  const now = c.months[0]!;
  return (
    <ListTiles
      record
      label={w.numbers}
      tiles={[
        { key: "individuals", label: w.individuals, value: c.activeClients, sub: c.seen === null ? w.active : t.office.records.center.seen(c.seen), tone: "main", href: centerTab(c.id, "individuals") },
        ...(authorizations ? [{ key: "ending", label: w.endingSoon, value: c.ending.length, sub: w.next30, tone: "short" as const, href: centerAuthorizations(c.id, "ending") }] : []),
        { key: "month", label: f.label(w.soFar(monthShort(now.month, lang))), short: f.label(f.monthShort(now.month)), value: tileDollars(monthCents(now)), sub: w.units(f.number(now.units, 0)), tone: "step", empty: !monthCents(now), href: `/billing/${c.id}` },
      ]}
    />
  );
}

async function Services({ c, canEdit }: { c: CenterPage; canEdit: boolean }) {
  const { lang, t } = await getWords();
  const w = t.office.centers;
  // Services in use first; an ended one shows only when nothing else does.
  const first = [...c.services].sort((a, b) => Number(b.active) - Number(a.active)).slice(0, SHORT_ROWS);
  return (
    <RecordSection
      id="center-services"
      title={w.services}
      card={false}
      action={canEdit && c.active && <Link href={centerForm.newService(c.id)} className="btn btn-sm max-sm:min-h-11">{w.form.addService}</Link>}
      all={first.length ? { href: centerTab(c.id, "services"), label: listPageWords(lang).record.seeAll(c.services.length) } : null}
    >
      {first.length ? (
        <ServicesTable short centerId={c.id} items={first} />
      ) : (
        <Card>
          <CardBody>
            <EmptyState size="sm" title={w.noServices} description={w.noServicesText} />
          </CardBody>
        </Card>
      )}
    </RecordSection>
  );
}

/** BILL-05, BILL-06: this month so far and the two before it. */
async function Invoices({ c }: { c: CenterPage }) {
  const { lang, t } = await getWords();
  return (
    <RecordSection id="center-invoices" title={t.office.centers.invoices} card={false} all={{ href: centerTab(c.id, "invoices"), label: listPageWords(lang).record.seeAll(c.counts.invoices) }}>
      <InvoicesTable short centerId={c.id} thisMonth={c.today.slice(0, 7)} items={c.months.slice(0, SHORT_ROWS)} />
    </RecordSection>
  );
}

function CallButton({ who, phone }: { who: string; phone: string }) {
  return (
    <a href={tel(phone)} className="btn btn-square" aria-label={who}>
      <Phone aria-hidden />
    </a>
  );
}

const ROW = "flex items-center gap-3 border-t border-base-200 py-3 first:border-t-0 first:pt-0 last:pb-0";

/** The vendor contact, where special incident reports go (D-102) and the Service Coordinators. */
async function WhoToCall({ c, canEdit }: { c: CenterPage; canEdit: boolean }) {
  const { t } = await getWords();
  const w = t.office.centers;
  const vendor = c.vendorContactName ?? w.vendorServices;
  return (
    <RecordSection
      id="center-call"
      title={w.call}
      action={
        canEdit && (
          <Link href={centerForm.contacts(c.id)} className="btn btn-sm max-sm:min-h-11" aria-label={`${t.common.edit}: ${t.office.records.center.contactsTitle}`}>
            {t.common.edit}
          </Link>
        )
      }
    >
      <CardBody className="gap-3">
        <ul className="flex flex-col">
          <li className={ROW}>
            <PersonAvatar name={vendor} photoId={null} size="sm" label={false} className="flex-none" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{vendor}</span>
              {c.vendorContactName && <span className="text-sm text-secondary">{w.vendorServices}</span>}
              {(c.vendorContactPhone || !c.vendorContactName) && <span className="text-sm text-secondary">{c.vendorContactPhone ?? w.noContact}</span>}
            </span>
            {c.vendorContactPhone && <CallButton who={w.callName(vendor)} phone={c.vendorContactPhone} />}
          </li>
          {c.coordinators.length <= SHORT_ROWS &&
            c.coordinators.map((p) => (
              <li key={p.name} className={ROW}>
                <PersonAvatar name={p.name} photoId={null} size="sm" label={false} className="flex-none" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-sm text-secondary">{w.coordinator}</span>
                  {p.email && <a href={`mailto:${p.email}`} className="link link-primary text-sm wrap-anywhere">{p.email}</a>}
                </span>
                {p.phone && <CallButton who={w.callName(p.name)} phone={p.phone} />}
              </li>
            ))}
          <li className={ROW}>
            <ShieldAlert aria-hidden className="flex-none" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{w.incidentReports}</span>
              {c.sirPhone && <span className="text-sm text-secondary">{c.sirPhone}</span>}
              {c.sirFax && <span className="text-sm text-secondary">{w.fax(c.sirFax)}</span>}
              {!c.sirPhone && !c.sirFax && <span className="text-sm text-secondary">{w.noPhoneOrFax}</span>}
            </span>
            {c.sirPhone && <CallButton who={w.callName(w.incidentReports)} phone={c.sirPhone} />}
          </li>
          {c.sirFormUrl && (
            <li className={`${ROW} row-link-host`}>
              <ExternalLink aria-hidden className="flex-none" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <a href={c.sirFormUrl} target="_blank" rel="noopener noreferrer" className="link link-hover self-start font-semibold row-link">{w.incidentForm}</a>
                <span className="text-sm text-secondary">{w.incidentFormText}</span>
              </span>
            </li>
          )}
          {c.coordinators.length > SHORT_ROWS && (
            <li className={ROW}>
              <CoordinatorsRow people={c.coordinators} />
            </li>
          )}
        </ul>
      </CardBody>
    </RecordSection>
  );
}

/** BILL-01: where its invoices go and how its worksheet is laid out. */
async function HowItBills({ c, canEdit }: { c: CenterPage; canEdit: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.office.centers;
  return (
    <RecordSection id="center-invoicing" title={w.invoicing} action={canEdit && <InvoicingDialog center={c} />}>
      <CardBody className="gap-3">
        <MetadataList>
          <MetadataItem label={w.sentThrough}>{w.eachMonth(terms.invoiceMethod[c.invoiceMethod])}</MetadataItem>
          <MetadataItem label={w.layout}>
            <span className="flex justify-end *:justify-end">
              {c.layoutCheckedOn ? <StateLabel text={w.checked} tone="ok" note={f.date(c.layoutCheckedOn)} /> : <StateLabel text={w.badge.layout} tone="warning" />}
            </span>
          </MetadataItem>
          <MetadataItem label={w.lines}>{terms.grouping[c.worksheetGrouping]}</MetadataItem>
          <MetadataItem label={w.rounding}>{terms.rounding[c.unitRounding]}</MetadataItem>
          <MetadataItem label={w.unitsPeriod}>{terms.unitsPeriod[c.unitsPeriod]}</MetadataItem>
        </MetadataList>
        {/* The agency's own words can run long: they get the card's full width. */}
        {c.ebillingNotes && (
          <div className="flex flex-col gap-1 border-t border-base-200 pt-3">
            <span className="text-secondary">{w.notes}</span>
            <p className="whitespace-pre-line">{c.ebillingNotes}</p>
          </div>
        )}
        {canEdit && <CheckLayoutLink id={c.id} checked={c.layoutCheckedOn !== null} />}
      </CardBody>
    </RecordSection>
  );
}
