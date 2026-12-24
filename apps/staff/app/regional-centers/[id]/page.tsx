import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, EmptyState, MetadataItem, MetadataList, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import type { CenterPage } from "@tendline/contracts";
import { ExternalLink, Phone, ShieldAlert, UserRound } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ActList } from "@/components/act-list";
import { AddLogLink } from "@/components/add-log-link";
import { SetUp } from "@/components/settings/set-up";
import { PersonAvatar } from "@/components/person-avatar";
import { PlacePeopleCard } from "@/components/place-people/place-people";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { centerState, monthShort } from "@/lib/billing";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerForm, centerPage, centerTodo, monthCents, monthText, shortOf, whereLine } from "../centers";
import { getCenterPage } from "../data";
import { CenterEdit, CenterMenu, CheckLayoutLink, CoordinatorsRow, InvoicingDialog, LayoutDialog } from "../dialogs";
import { EditServiceButton, RatesDialog } from "../service-dialogs";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ all?: string }>;
}

/** Rows a section shows before "All N" (D-131). */
const SHOWN = 3;
const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.center };
}

/**
 * PLAT-07, BILL-01 (D-114, D-131): one Regional Center: what to do, its
 * numbers, whose authorizations end soon, its services and invoices, beside
 * who to call, how it is invoiced and who is assigned.
 */
export default async function RegionalCenterPage({ params, searchParams }: Props) {
  const [{ id }, { all }, can] = await Promise.all([params, searchParams, rights()]);
  const c = await getCenterPage(id);
  if (!c) notFound();
  const { lang, t } = await getWords();
  const w = t.office.centers;
  const last = c.months[1]!.month;
  const logging = can.schedule && c.active;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.title, href: "/regional-centers" }, { label: c.name }]} />

      <RecordHeader
        titleId="center-title"
        title={c.name}
        photo={<PersonAvatar name={c.name} photoId={null} shape="rounded" size="lg" label={false} />}
        badge={!c.active && <Badge color="neutral" variant="soft">{w.inactive}</Badge>}
        facts={whereLine(c, lang)}
        actions={
          <>
            {logging ? <SetUp page="regionalCenters" /> : can.settings && <CenterEdit center={c} />}
            {!(logging && can.settings) && <Link href={`/billing/${c.id}`} className={logging ? "btn" : "btn btn-primary"}>{w.openWorksheet}</Link>}
            {/* D-146: the main job; Edit and the worksheet wait behind More. */}
            {logging && <AddLogLink start={{ center: c.id }} />}
            {can.settings && <CenterMenu center={c} worksheet={logging ? `/billing/${c.id}` : null} />}
          </>
        }
      />

      <ActList title={t.office.billing.home.todo.title} lines={centerTodo(c, can, lang)} />
      {can.settings && <LayoutDialog center={c} month={monthShort(last, lang)} sheet={`/billing/${c.id}?month=${last}`} />}

      <RecordColumns
        main={
          <>
            <Numbers c={c} />
            <Ending c={c} />
            <Services c={c} canEdit={can.settings} all={all === "services"} />
            <Invoices c={c} />
          </>
        }
        side={
          <>
            <WhoToCall c={c} canEdit={can.settings} />
            <HowYouInvoice c={c} canEdit={can.settings} />
            {can.placeAssignments && <PlacePeopleCard kind="center" id={c.id} name={shortOf(c)} path={centerPage(c.id)} active={c.active} />}
          </>
        }
      />
    </div>
  );
}

async function Numbers({ c }: { c: CenterPage }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  const [now, last] = [c.months[0]!, c.months[1]!];
  const stats = [
    { title: w.individuals, value: c.activeClients, text: c.seen === null ? w.active : w.seen(c.seen) },
    { title: w.authorizationsEnding, value: c.ending.length, text: w.next30 },
    { title: f.label(w.soFar(monthShort(now.month, lang))), value: f.money(monthCents(now)), text: w.units(f.number(now.units, 2)) },
    { title: f.label(w.invoiceOf(monthShort(last.month, lang))), value: f.money(monthCents(last)), text: monthText(last, lang) },
  ];
  return (
    <StatStrip label={w.numbers}>
      {stats.map((s) => (
        <Stat key={s.title}>
          <StatTitle>{s.title}</StatTitle>
          <StatValue className="tabular-nums">{s.value}</StatValue>
          <StatDesc>{s.text}</StatDesc>
        </Stat>
      ))}
    </StatStrip>
  );
}

/** AUTH-04: whose authorizations end within 30 days with nothing after them, soonest first. */
async function Ending({ c }: { c: CenterPage }) {
  const { t, f } = await getWords();
  const w = t.office.centers;
  const people = `/individuals?rc=${c.id}`;
  return (
    <RecordSection
      id="center-ending"
      title={w.endingTitle}
      card={false}
      all={c.ending.length > SHOWN ? { href: `${people}&attention=ending`, label: t.office.records.center.allEnding(c.ending.length) } : null}
    >
    <p className="-mt-2 text-sm text-secondary">{c.ending.length ? w.endingText : w.noEnding}</p>
    {c.ending.length > 0 && (
    <Card className="card-table @container">
        <Table size="sm" stack="xl">
          <caption className="sr-only">{w.endingTitle}</caption>
          <thead>
            <tr>
              <th scope="col">{w.individual}</th>
              <th scope="col" className="hidden @xl:table-cell">{w.ends}</th>
              <th scope="col" className="hidden @xl:table-cell">{w.coordinator}</th>
            </tr>
          </thead>
          <tbody>
            {c.ending.slice(0, SHOWN).map((e) => {
              const left = w.left(f.units(e.unitsLeft, e.service.unit));
              const asked = e.asked && <StateLabel text={w.asked} tone="waiting" />;
              return (
                <tr key={e.id} className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/individuals/${e.client.id}`} className="link link-hover self-start font-semibold row-link">
                        {e.client.firstName} {e.client.lastName}
                      </Link>
                      <span className="text-sm text-secondary">{e.service.name}</span>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 @xl:hidden">{w.endsOn(f.dateShort(e.endDate))}. {left}. {asked}</span>
                      {e.coordinator && <span className="text-sm text-secondary @xl:hidden">{w.coordinatorIs(e.coordinator)}</span>}
                    </span>
                  </th>
                  <td className="hidden @xl:table-cell">
                    <span className="flex flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 whitespace-nowrap">{f.dateShort(e.endDate)} {asked}</span>
                      <span className="text-sm text-secondary">{left}</span>
                    </span>
                  </td>
                  <td className="hidden @xl:table-cell">{e.coordinator ?? <span className="text-secondary">{w.quiet}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
    </Card>
    )}
    {c.activeClients > 0 && (
      <Link href={people} className="link link-primary w-fit text-sm font-semibold">{w.seeIndividuals(c.activeClients)}</Link>
    )}
    </RecordSection>
  );
}

/** PLAT-07: what the center pays for, with its codes and rate. Ended services stay behind a link. */
async function Services({ c, canEdit, all }: { c: CenterPage; canEdit: boolean; all: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.office.centers;
  const ended = c.services.filter((s) => !s.active);
  const shown = all ? c.services : c.services.filter((s) => s.active);
  return (
    <RecordSection
      id="center-services"
      title={w.services}
      card={false}
      action={canEdit && c.active && <Link href={centerForm.newService(c.id)} className="btn btn-sm max-sm:min-h-11">{t.office.centers.form.addService}</Link>}
    >
    <p className="-mt-2 text-sm text-secondary">{w.servicesText}</p>
    <Card className="card-table @container">
      {shown.length > 0 ? (
        <Table size="sm" stack="xl">
          <caption className="sr-only">{w.services}</caption>
          <thead>
            <tr>
              <th scope="col">{w.service}</th>
              <th scope="col" className="hidden @2xl:table-cell">{w.vendorNumber}</th>
              <th scope="col" className="hidden @2xl:table-cell">{w.code}</th>
              <th scope="col" className="hidden @xl:table-cell">{w.rate}</th>
              <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => {
              const rate = (
                <span className="flex flex-col items-start gap-0.5">
                  {s.currentRate ? (
                    <span className="whitespace-nowrap"><span className="tabular-nums">{f.money(s.currentRate.rateCents)}</span> <span className="text-secondary">{terms.unitPer[s.unit]}</span></span>
                  ) : (
                    <StateLabel text={w.badge.rate} tone="warning" />
                  )}
                  {s.nextRate && <span className="text-sm text-secondary">{w.rateFrom(f.money(s.nextRate.rateCents), f.date(s.nextRate.effectiveFrom))}</span>}
                </span>
              );
              return (
                <tr key={s.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold">{s.name}</span>
                        {!s.active && <StateLabel text={w.ended} tone="muted" />}
                        {s.active && s.kind === null && <StateLabel text={w.badge.kind} tone="warning" />}
                      </span>
                      <span className="@xl:hidden">{rate}</span>
                      <span className="text-sm text-secondary @2xl:hidden">{w.codesLine(s.vendorNumber, s.serviceCode, s.subCode)}</span>
                    </span>
                  </th>
                  <td className="hidden @2xl:table-cell">{s.vendorNumber}</td>
                  <td className="hidden @2xl:table-cell">
                    <span className="flex flex-col gap-0.5">
                      <span>{s.serviceCode}</span>
                      {s.subCode && <span className="text-sm whitespace-nowrap text-secondary">{w.subCodeIs(s.subCode)}</span>}
                    </span>
                  </td>
                  <td className="hidden @xl:table-cell">{rate}</td>
                  <td className="w-px text-end">{canEdit ? <EditServiceButton service={s} href={centerForm.service(c.id, s.id)} /> : s.rates.length > 0 && <RatesDialog service={s} />}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : (
        <CardBody>
          <EmptyState size="sm" title={w.noServices} description={w.noServicesText} />
        </CardBody>
      )}
      {ended.length > 0 && (
        <CardBody className="py-3">
          <Link href={all ? `${centerPage(c.id)}#center-services` : `${centerPage(c.id)}?all=services#center-services`} className="link link-primary w-fit font-semibold">
            {all ? w.hideEnded : w.seeEnded(ended.length)}
          </Link>
        </CardBody>
      )}
    </Card>
    </RecordSection>
  );
}

/** BILL-05, BILL-06: this month so far and the two before it. A row opens the month's worksheet. */
async function Invoices({ c }: { c: CenterPage }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  return (
    <RecordSection id="center-invoices" title={w.invoices} card={false} all={{ href: "/billing", label: w.seeBilling }}>
    <p className="-mt-2 text-sm text-secondary">{w.invoicesText}</p>
    <Card className="card-table @container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.invoices}</caption>
        <thead>
          <tr>
            <th scope="col">{w.month}</th>
            <th scope="col" className="hidden text-end @md:table-cell">{w.amount}</th>
            <th scope="col" className="hidden @md:table-cell">{w.state}</th>
          </tr>
        </thead>
        <tbody>
          {c.months.map((m, i) => {
            const state = centerState(m, lang);
            const note = state.note ?? (m.held > 0 && !m.invoice ? w.heldN(m.held) : null);
            const badge = <StateLabel {...state} note={note} />;
            const amount = f.money(monthCents(m));
            return (
              <tr key={m.month} className="row-link-host">
                <th scope="row" className="font-normal">
                  <span className="flex flex-col gap-1">
                    <span className="flex justify-between gap-3">
                      <Link href={`/billing/${c.id}${i === 0 ? "" : `?month=${m.month}`}`} className="link link-hover self-start font-semibold row-link">{f.label(f.month(m.month))}</Link>
                      <span className="tabular-nums @md:hidden">{amount}</span>
                    </span>
                    <span className="@md:hidden">{badge}</span>
                  </span>
                </th>
                <td className="hidden text-end tabular-nums @md:table-cell">{amount}</td>
                <td className="hidden @md:table-cell">{badge}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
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
          <Link href={centerForm.contacts(c.id)} className="btn btn-sm max-sm:min-h-11" aria-label={t.office.records.center.contactsTitle}>
            {t.common.edit}
          </Link>
        )
      }
    >
      <CardBody className="gap-3">
        <ul className="flex flex-col">
          <li className={ROW}>
            <UserRound aria-hidden className="flex-none" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{vendor}</span>
              {c.vendorContactName && <span className="text-sm text-secondary">{w.vendorServices}</span>}
              {(c.vendorContactPhone || !c.vendorContactName) && <span className="text-sm text-secondary">{c.vendorContactPhone ?? w.noContact}</span>}
            </span>
            {c.vendorContactPhone && <CallButton who={w.callName(vendor)} phone={c.vendorContactPhone} />}
          </li>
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
          {c.coordinators.length > 0 && (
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
async function HowYouInvoice({ c, canEdit }: { c: CenterPage; canEdit: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.office.centers;
  return (
    <RecordSection id="center-invoicing" title={w.invoicing} action={canEdit && <InvoicingDialog center={c} />}>
      <CardBody>
        <MetadataList layout="stack">
          <MetadataItem label={w.sentThrough}>{w.eachMonth(terms.invoiceMethod[c.invoiceMethod])}</MetadataItem>
          <MetadataItem label={w.layout}>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {c.layoutCheckedOn ? <StateLabel text={w.checked} tone="ok" note={f.date(c.layoutCheckedOn)} /> : !canEdit && <StateLabel text={w.badge.layout} tone="warning" />}
              {canEdit && <CheckLayoutLink id={c.id} checked={c.layoutCheckedOn !== null} />}
            </span>
          </MetadataItem>
          <MetadataItem label={w.lines}>{terms.grouping[c.worksheetGrouping]}</MetadataItem>
          <MetadataItem label={w.rounding}>{terms.rounding[c.unitRounding]}</MetadataItem>
          <MetadataItem label={w.notes}>
            {c.ebillingNotes ? <span className="whitespace-pre-line">{c.ebillingNotes}</span> : <span className="text-secondary">{w.noNotes}</span>}
          </MetadataItem>
        </MetadataList>
      </CardBody>
    </RecordSection>
  );
}
