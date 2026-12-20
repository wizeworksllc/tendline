import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Heading, Stat, StatDesc, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import { StatStrip } from "@tendline/ui/stat-strip";
import type { RegionalCenterDetail, VendorService } from "@tendline/contracts";
import { AddServiceDialog, ContactsDialog, CoordinatorsDialog, EditDetailsDialog, NotesDialog, RatesDialog, SirContactsDialog } from "./dialogs";
import { Definitions, Muted } from "@/components/definitions";
import { PlacePeople } from "@/components/place-people/place-people";
import { StateLabel } from "@/components/state-label";
import { centerState, monthShort } from "@/lib/billing";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { invoiceLine } from "./format";
import { ActiveForm } from "./inline-forms";
import { WorksheetStatus } from "./worksheet-status";

/** The open Regional Center, below the table (D-25). */
export async function CenterDetail({ center }: { center: RegionalCenterDetail }) {
  const [{ lang, t, terms, f }, { settings: canEdit, placeAssignments }] = await Promise.all([getWords(), rights()]);
  const w = t.settings.centers;
  const notSet = t.settings.notSet;
  const short = center.shortName ?? center.name;
  return (
    <article aria-labelledby="rc-title" className="flex flex-col gap-6 pt-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Heading level={2} size={5} id="rc-title">{center.name}</Heading>
            {center.shortName && (
              <Badge variant="outline" className="font-mono">{center.shortName}</Badge>
            )}
          </div>
          <span className="text-secondary">{invoiceLine(center.invoiceMethod, center.counties, lang)}</span>
        </div>
        {canEdit && <EditDetailsDialog center={center} />}
      </div>

      <Tiles center={center} />

      <section aria-labelledby="rc-services" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <Heading level={3} size={6} id="rc-services">{w.vendored}</Heading>
          {canEdit && <AddServiceDialog center={center} />}
        </div>
        {center.services.length ? (
          <ServicesTable services={center.services} canEdit={canEdit} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" title={w.noServices} description={w.noServicesText(short)} />
            </CardBody>
          </Card>
        )}
        <p className="text-secondary">{w.rateNote}</p>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section aria-labelledby="rc-worksheet" className="flex flex-col gap-3">
          <div className="flex min-h-9 items-baseline justify-between gap-3">
            <Heading level={3} size={6} id="rc-worksheet">
              {center.invoiceMethod === "ebilling" ? w.ebillingWorksheet : w.invoiceWorksheet}
            </Heading>
            <Link href={`/billing/${center.id}`} className="link link-primary shrink-0 whitespace-nowrap">{w.openWorksheet}</Link>
          </div>
          <Definitions
            rows={[
              [
                w.layout,
                <div key="layout" className="flex flex-col items-end gap-1">
                  <WorksheetStatus checked={center.layoutCheckedOn !== null} />
                  <span>
                    {center.layoutCheckedOn ? w.layoutChecked(short, f.date(center.layoutCheckedOn)) : w.layoutUnchecked(short)}
                  </span>
                </div>,
              ],
              [w.groupedBy, terms.grouping[center.worksheetGrouping]],
              [w.unitRounding, terms.rounding[center.unitRounding]],
              center.invoiceMethod === "ebilling" ? [w.signIn, w.signInText] : [w.sent, w.sentText],
            ]}
          />
        </section>

        <section aria-labelledby="rc-contacts" className="flex flex-col gap-3">
          <div className="flex min-h-9 items-baseline justify-between gap-3">
            <Heading level={3} size={6} id="rc-contacts">{w.contacts}</Heading>
            {canEdit && <ContactsDialog center={center} />}
          </div>
          <Definitions
            rows={[
              [w.vendorServices, center.vendorContactName ?? <Muted key="n">{notSet}</Muted>],
              [
                t.settings.phone,
                center.vendorContactPhone ? (
                  <a key="p" href={`tel:${center.vendorContactPhone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">
                    {center.vendorContactPhone}
                  </a>
                ) : (
                  <Muted key="p">{notSet}</Muted>
                ),
              ],
              [
                w.coordinators,
                center.coordinators.length ? (
                  <CoordinatorsDialog key="sc" center={center} />
                ) : (
                  <Muted key="sc">{w.noCoordinators}</Muted>
                ),
              ],
            ]}
          />
        </section>
      </div>

      <section aria-labelledby="rc-sir" className="flex flex-col gap-3">
        <div className="flex min-h-9 items-baseline justify-between gap-3">
          <Heading level={3} size={6} id="rc-sir">{w.sir}</Heading>
          {canEdit && <SirContactsDialog center={center} />}
        </div>
        <Definitions
          rows={[
            [
              w.sirPhone,
              center.sirPhone ? (
                <a key="p" href={`tel:${center.sirPhone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">{center.sirPhone}</a>
              ) : (
                <Muted key="p">{notSet}</Muted>
              ),
            ],
            [w.sirFax, center.sirFax ? <span key="f" className="whitespace-nowrap tabular-nums">{center.sirFax}</span> : <Muted key="f">{notSet}</Muted>],
            [
              w.sirFormUrl,
              center.sirFormUrl ? (
                <a key="u" href={center.sirFormUrl} target="_blank" rel="noopener noreferrer" className="link link-primary whitespace-nowrap">{w.openForm}</a>
              ) : (
                <Muted key="u">{notSet}</Muted>
              ),
            ],
          ]}
        />
      </section>

      {placeAssignments && <PlacePeople kind="center" id={center.id} name={short} path={`/regional-centers/${center.id}`} active={center.active} level={3} />}

      <section aria-labelledby="rc-notes" className="flex flex-col gap-3">
        <div className="flex min-h-9 items-baseline justify-between gap-3">
          <Heading level={3} size={6} id="rc-notes">{w.notes}</Heading>
          {canEdit && <NotesDialog center={center} />}
        </div>
        {center.ebillingNotes ? (
          <Card>
            <CardBody>
              <p className="whitespace-pre-line">{center.ebillingNotes}</p>
            </CardBody>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" title={w.noNotes} description={w.noNotesText(short)} />
            </CardBody>
          </Card>
        )}
      </section>

      {canEdit && <ActiveForm center={center} />}
    </article>
  );
}

/** Counts from client records, and where this month's and last month's billing stand (BILL-01, BILL-05). */
async function Tiles({ center }: { center: RegionalCenterDetail }) {
  const { lang, t, f } = await getWords();
  const w = t.settings.centers;
  const { month, current, lastMonth, last } = center.billing;
  const sheet = `/billing/${center.id}`;
  return (
    <StatStrip>
      <Stat>
        <StatTitle>{w.activeClients}</StatTitle>
        <StatValue className="tabular-nums">{center.activeClients}</StatValue>
        <StatDesc><Link href={`/individuals?rc=${center.id}`} className="link link-primary">{w.seeClients}</Link></StatDesc>
      </Stat>
      <Stat>
        <StatTitle>{w.ending}</StatTitle>
        <StatValue className="tabular-nums">{center.authorizationsEnding}</StatValue>
        <StatDesc>
          {center.authorizationsEnding ? (
            <Link href={`/individuals?rc=${center.id}&attention=ending`} className="link link-primary">{w.review}</Link>
          ) : (
            w.noneEnding
          )}
        </StatDesc>
      </Stat>
      <Stat>
        <StatTitle>{f.label(w.soFar(monthShort(month, lang)))}</StatTitle>
        <StatValue className="tabular-nums">{dollars(current.amountCents)}</StatValue>
        <StatDesc>
          {w.units(f.number(current.units, 2))}
          {current.held > 0 && <span className="font-semibold text-error">{w.held(current.held)}</span>}
          {" · "}
          <Link href={sheet} className="link link-primary">{w.openWorksheet}</Link>
        </StatDesc>
      </Stat>
      <Stat>
        <StatTitle>{w.monthInvoice(monthShort(lastMonth, lang))}</StatTitle>
        <StatValue className="tabular-nums">{dollars(last.invoice?.amountCents ?? last.amountCents)}</StatValue>
        <StatDesc><LastMonth center={center} /></StatDesc>
      </Stat>
    </StatStrip>
  );
}

async function LastMonth({ center }: { center: RegionalCenterDetail }) {
  const { lang, t, f } = await getWords();
  const w = t.settings.centers;
  const { lastMonth, last } = center.billing;
  const i = last.invoice;
  const href = `/billing/${center.id}?month=${lastMonth}`;
  if (i?.paidCents != null) return <StateLabel {...centerState(last, lang)} />;
  if (i) return <>{w.entered(f.dateShort(i.enteredOn), i.enteredBy)}</>;
  if (!last.lines) return <>{t.shared.billing.nothingToBill}</>;
  return (
    <>
      <span className="font-semibold text-error">{w.notEntered}</span>
      {" · "}
      <Link href={href} className="link link-primary">{w.openAndEnter}</Link>
    </>
  );
}

async function ServicesTable({ services, canEdit }: { services: VendorService[]; canEdit: boolean }) {
  const { t, terms, f } = await getWords();
  const s = t.settings;
  const w = s.centers;
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{s.service}</th>
            <th scope="col">{w.vendorNo}</th>
            <th scope="col">{w.serviceCode}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.subCode}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.unit}</th>
            <th scope="col" className="text-right">{s.rate}</th>
            <th scope="col">{w.effective}</th>
          </tr>
        </thead>
        <tbody>
          {services.map((x) => (
            <tr key={x.id}>
              <th scope="row">
                <RatesDialog service={x} canEdit={canEdit} />
                <div className="font-normal text-secondary">{x.kind ? terms.serviceLong[x.kind] : w.noKind}</div>
              </th>
              <td data-label={w.vendorNo}><span className="font-mono">{x.vendorNumber}</span></td>
              <td data-label={w.serviceCode} className="whitespace-nowrap">
                <span className="font-mono">{x.serviceCode}</span>
                {/* Narrower than a full table: the sub-code joins the code, as on the eBilling screen. */}
                {x.subCode && <span className="font-mono @4xl:hidden">-{x.subCode}</span>}
              </td>
              <td data-label={w.subCode} className="hidden @4xl:table-cell">{x.subCode ? <span className="font-mono">{x.subCode}</span> : <span aria-label={t.common.none}>—</span>}</td>
              <td data-label={w.unit} className="hidden @4xl:table-cell">{terms.unit[x.unit]}</td>
              <td data-label={s.rate} className="text-right">
                {x.currentRate ? <span className="font-mono">{dollars(x.currentRate.rateCents)}</span> : <Muted>{w.noneYet}</Muted>}
                <div className="text-sm text-secondary @4xl:hidden">{terms.unit[x.unit]}</div>
                {x.nextRate && (
                  <div className="text-secondary">{w.rateFrom(dollars(x.nextRate.rateCents), f.date(x.nextRate.effectiveFrom))}</div>
                )}
              </td>
              <td data-label={w.effective} className="whitespace-nowrap text-secondary">
                {x.currentRate ? f.date(x.currentRate.effectiveFrom) : <Muted>{t.shared.authorization.notStarted}</Muted>}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
