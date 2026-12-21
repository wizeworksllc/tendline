import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Heading, MetadataItem, MetadataList, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import type { CenterPage, VendorService } from "@tendline/contracts";
import { ExternalLink, Phone, ShieldAlert, UserRound } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { ActList } from "@/components/act-list";
import { PlacePeopleCard } from "@/components/place-people/place-people";
import { StateLabel } from "@/components/state-label";
import { centerState, monthShort } from "@/lib/billing";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerPage, centerTodo, monthCents, monthText, shortOf, whereLine } from "../centers";
import { getCenterPage } from "../data";
import { CenterMenu, CheckLayoutLink, ContactsDialog, CoordinatorsRow, InvoicingDialog, LayoutDialog } from "../dialogs";
import { AddServiceDialog, EditServiceButton, EditServiceLink, RatesDialog } from "../service-dialogs";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ all?: string }>;
}

/** Rows shown before "See all" (D-62). */
const SHOWN = 3;
const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.center };
}

/**
 * PLAT-07, BILL-01 (D-114): one Regional Center: what to do, its numbers, whose
 * authorizations end soon, its services and invoices, beside who to call, how
 * it is invoiced and who is assigned. On a phone, who to call comes first.
 */
export default async function RegionalCenterPage({ params, searchParams }: Props) {
  const [{ id }, { all }, can] = await Promise.all([params, searchParams, rights()]);
  const c = await getCenterPage(id);
  if (!c) notFound();
  const { lang, t } = await getWords();
  const w = t.office.centers;
  const gapOf = (s: VendorService) => c.gaps.find((g) => g.needs === "rate" && g.service.id === s.id);
  const last = c.months[1]!.month;
  return (
    <article aria-labelledby="center-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li>
          <Link href="/regional-centers">{w.title}</Link>
        </li>
        <li>
          <span aria-current="page">{c.name}</span>
        </li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="center-title">{c.name}</h1>
            {!c.active && <Badge color="neutral" variant="soft">{w.inactive}</Badge>}
          </div>
          <p className="text-secondary">{whereLine(c, lang)}</p>
        </div>
        <div className="flex gap-2.5 max-sm:w-full max-sm:*:first:flex-1">
          <Link href={`/billing/${c.id}`} className="btn">{w.openWorksheet}</Link>
          {can.settings && <CenterMenu center={c} />}
        </div>
      </header>

      <ActList title={t.office.billing.home.todo.title} lines={centerTodo(c, can, lang)} />
      {can.settings && (
        <>
          <LayoutDialog center={c} month={monthShort(last, lang)} sheet={`/billing/${c.id}?month=${last}`} />
          {c.services.filter((s) => c.gaps.some((g) => g.service.id === s.id)).map((s) => <EditServiceLink key={s.id} service={s} center={c.name} gap={gapOf(s)} />)}
        </>
      )}

      {/* Below xl the two columns open up into one, so the cards can be put in the order a phone needs. */}
      <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
        <div className="max-md:order-2 xl:col-span-2">
          <Numbers c={c} />
        </div>
        <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
          <Ending c={c} className="max-md:order-3" />
          <Services c={c} canEdit={can.settings} all={all === "services"} className="max-md:order-3" />
          <Invoices c={c} className="max-md:order-3" />
        </div>
        <div className="flex min-w-0 flex-col gap-6 max-md:contents md:max-xl:grid md:max-xl:grid-cols-2 md:max-xl:items-start">
          <WhoToCall c={c} canEdit={can.settings} />
          <HowYouInvoice c={c} canEdit={can.settings} />
          {can.placeAssignments && (
            <div className="max-md:order-5">
              <PlacePeopleCard kind="center" id={c.id} name={shortOf(c)} path={centerPage(c.id)} active={c.active} />
            </div>
          )}
        </div>
      </div>
    </article>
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
async function Ending({ c, className }: { c: CenterPage; className: string }) {
  const { t, f } = await getWords();
  const w = t.office.centers;
  const people = `/individuals?rc=${c.id}`;
  return (
    <Card className={`card-table @container ${className}`}>
      <CardBody className="gap-0.5 pb-3">
        <Heading level={2} size={5}>{w.endingTitle}</Heading>
        <p className="text-sm text-secondary">{c.ending.length ? w.endingText : w.noEnding}</p>
      </CardBody>
      {c.ending.length > 0 && (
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
      )}
      {c.activeClients > 0 && (
        <CardBody className="flex-row flex-wrap gap-x-5 gap-y-1 py-3">
          {c.ending.length > SHOWN && <Link href={`${people}&attention=ending`} className="link link-primary w-fit font-semibold">{w.seeEnding(c.ending.length)}</Link>}
          <Link href={people} className="link link-primary w-fit font-semibold">{w.seeIndividuals(c.activeClients)}</Link>
        </CardBody>
      )}
    </Card>
  );
}

/** PLAT-07: what the center pays for, with its codes and rate. Ended services stay behind a link. */
async function Services({ c, canEdit, all, className }: { c: CenterPage; canEdit: boolean; all: boolean; className: string }) {
  const { t, terms, f } = await getWords();
  const w = t.office.centers;
  const ended = c.services.filter((s) => !s.active);
  const shown = all ? c.services : c.services.filter((s) => s.active);
  return (
    <Card className={`card-table @container ${className}`}>
      <CardBody className="gap-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <Heading level={2} size={5}>{w.services}</Heading>
            <p className="text-sm text-secondary">{w.servicesText}</p>
          </div>
          {canEdit && c.active && <AddServiceDialog centerId={c.id} center={shortOf(c)} />}
        </div>
      </CardBody>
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
              const gap = c.gaps.find((g) => g.needs === "rate" && g.service.id === s.id);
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
                  <td className="w-px text-end">{canEdit ? <EditServiceButton service={s} center={c.name} gap={gap} /> : s.rates.length > 0 && <RatesDialog service={s} />}</td>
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
          <Link href={all ? centerPage(c.id) : `${centerPage(c.id)}?all=services`} scroll={false} className="link link-primary w-fit font-semibold">
            {all ? w.hideEnded : w.seeEnded(ended.length)}
          </Link>
        </CardBody>
      )}
    </Card>
  );
}

/** BILL-05, BILL-06: this month so far and the two before it. A row opens the month's worksheet. */
async function Invoices({ c, className }: { c: CenterPage; className: string }) {
  const { lang, t, f } = await getWords();
  const w = t.office.centers;
  return (
    <Card className={`card-table @container ${className}`}>
      <CardBody className="gap-0.5 pb-3">
        <Heading level={2} size={5}>{w.invoices}</Heading>
        <p className="text-sm text-secondary">{w.invoicesText}</p>
      </CardBody>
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
      <CardBody className="py-3">
        <Link href="/billing" className="link link-primary w-fit font-semibold">{w.seeBilling}</Link>
      </CardBody>
    </Card>
  );
}

function CallButton({ who, phone }: { who: string; phone: string }) {
  return (
    <a href={tel(phone)} className="btn btn-square" aria-label={who}>
      <Phone aria-hidden />
    </a>
  );
}

const ROW = "flex items-center gap-3 border-t border-base-200 py-3 last:pb-0";

/** The vendor contact, where special incident reports go (D-102) and the Service Coordinators. */
async function WhoToCall({ c, canEdit }: { c: CenterPage; canEdit: boolean }) {
  const { t } = await getWords();
  const w = t.office.centers;
  const vendor = c.vendorContactName ?? w.vendorServices;
  return (
    <Card className="max-md:order-1">
      <CardBody className="gap-3">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={5}>{w.call}</Heading>
          {canEdit && <ContactsDialog center={c} />}
        </div>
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
    </Card>
  );
}

/** BILL-01: where its invoices go and how its worksheet is laid out. */
async function HowYouInvoice({ c, canEdit }: { c: CenterPage; canEdit: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.office.centers;
  return (
    <Card className="max-md:order-4 md:max-xl:row-span-2">
      <CardBody className="gap-3">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={5}>{w.invoicing}</Heading>
          {canEdit && <InvoicingDialog center={c} />}
        </div>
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
    </Card>
  );
}
