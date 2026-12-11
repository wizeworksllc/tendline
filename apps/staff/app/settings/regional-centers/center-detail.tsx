import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import type { RegionalCenterDetail, VendorService } from "@tendline/contracts";
import { AddServiceDialog, ContactsDialog, CoordinatorsDialog, EditDetailsDialog, NotesDialog, RatesDialog } from "./dialogs";
import { Definitions, Muted } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { centerState, monthShort, unitsText } from "@/lib/billing";
import { dollars, formatDay, formatShortDay } from "@/lib/format";
import { words } from "@/lib/words";
import { getWords } from "@/lib/lang";
import { invoiceLine } from "./format";
import { ActiveForm } from "./inline-forms";
import { WorksheetStatus } from "./worksheet-status";

/** The open Regional Center, below the table (D-25). */
export function CenterDetail({ center }: { center: RegionalCenterDetail }) {
  const short = center.shortName ?? center.name;
  return (
    <article aria-labelledby="rc-title" className="flex flex-col gap-6 pt-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id="rc-title">{center.name}</h2>
            {center.shortName && (
              <Badge variant="outline" className="font-mono">{center.shortName}</Badge>
            )}
          </div>
          <span className="text-secondary">{invoiceLine(center.invoiceMethod, center.counties)}</span>
        </div>
        <EditDetailsDialog center={center} />
      </div>

      <Tiles center={center} />

      <section aria-labelledby="rc-services" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="rc-services">Vendored services</h3>
          <AddServiceDialog center={center} />
        </div>
        {center.services.length ? (
          <ServicesTable services={center.services} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" title="No services yet" description={`Add each service ${short} authorizes, with its vendor number, codes and rate.`} />
            </CardBody>
          </Card>
        )}
        <p className="text-secondary">
          Visits bill at the rate in effect on the visit date. A new rate is added with its start date; past rates are
          kept for corrections and audits.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-labelledby="rc-worksheet" className="flex flex-col gap-3">
          <div className="flex min-h-9 items-baseline justify-between gap-3">
            <h3 id="rc-worksheet">
              {center.invoiceMethod === "ebilling" ? "eBilling worksheet" : "Invoice worksheet"}
            </h3>
            <Link href={`/billing/${center.id}`} className="link link-primary shrink-0 whitespace-nowrap">Open worksheet</Link>
          </div>
          <Definitions
            rows={[
              [
                "Layout",
                <div key="layout" className="flex flex-col items-end gap-1">
                  <WorksheetStatus checked={center.layoutCheckedOn !== null} />
                  <span>
                    {center.layoutCheckedOn
                      ? `Matches the ${short} invoice screen. Checked against a sample on ${formatDay(center.layoutCheckedOn)}.`
                      : `Compare the worksheet with a sample ${short} invoice, then record the date in Edit details.`}
                  </span>
                </div>,
              ],
              ["Grouped by", words.grouping[center.worksheetGrouping]],
              ["Unit rounding", words.rounding[center.unitRounding]],
              center.invoiceMethod === "ebilling"
                ? ["Sign-in", "Each biller uses their own eBilling account. Tendline never stores eBilling passwords."]
                : ["Sent", "On paper, to the center's billing office"],
            ]}
          />
        </section>

        <section aria-labelledby="rc-contacts" className="flex flex-col gap-3">
          <div className="flex min-h-9 items-baseline justify-between gap-3">
            <h3 id="rc-contacts">Contacts</h3>
            <ContactsDialog center={center} />
          </div>
          <Definitions
            rows={[
              ["Vendor services", center.vendorContactName ?? <Muted key="n">Not set</Muted>],
              [
                "Phone",
                center.vendorContactPhone ? (
                  <a key="p" href={`tel:${center.vendorContactPhone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">
                    {center.vendorContactPhone}
                  </a>
                ) : (
                  <Muted key="p">Not set</Muted>
                ),
              ],
              [
                "Service Coordinators",
                center.coordinators.length ? (
                  <CoordinatorsDialog key="sc" center={center} />
                ) : (
                  <Muted key="sc">None on the active clients</Muted>
                ),
              ],
            ]}
          />
        </section>
      </div>

      <section aria-labelledby="rc-notes" className="flex flex-col gap-3">
        <div className="flex min-h-9 items-baseline justify-between gap-3">
          <h3 id="rc-notes">Notes for billing</h3>
          <NotesDialog center={center} />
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
              <EmptyState size="sm" title="No notes yet" description={`Add anything billing staff should know about ${short}. No client details.`} />
            </CardBody>
          </Card>
        )}
      </section>

      <ActiveForm center={center} />
    </article>
  );
}

/** Counts from client records, and where this month's and last month's billing stand (BILL-01, BILL-05). */
async function Tiles({ center }: { center: RegionalCenterDetail }) {
  const { lang } = await getWords();
  const { month, current, lastMonth, last } = center.billing;
  const sheet = `/billing/${center.id}`;
  return (
    <Card>
      <Stats className="grid w-full auto-cols-fr xl:grid-flow-col max-xl:stats-vertical">
        <Stat>
          <StatTitle>Active clients</StatTitle>
          <StatValue className="tabular-nums">{center.activeClients}</StatValue>
          <StatDesc><Link href={`/clients?rc=${center.id}`} className="link link-primary">See clients</Link></StatDesc>
        </Stat>
        <Stat>
          <StatTitle>Authorizations ending in 30 days</StatTitle>
          <StatValue className="tabular-nums">{center.authorizationsEnding}</StatValue>
          <StatDesc>
            {center.authorizationsEnding ? (
              <Link href={`/clients?rc=${center.id}&attention=ending`} className="link link-primary">Review</Link>
            ) : (
              "None need renewal yet"
            )}
          </StatDesc>
        </Stat>
        <Stat>
          <StatTitle>{monthShort(month, lang)} so far</StatTitle>
          <StatValue className="tabular-nums">{dollars(current.amountCents)}</StatValue>
          <StatDesc>
            {unitsText(current.units)} units
            {current.held > 0 && <span className="font-semibold text-error">, {current.held} held</span>}
            {" · "}
            <Link href={sheet} className="link link-primary">Open worksheet</Link>
          </StatDesc>
        </Stat>
        <Stat>
          <StatTitle>{monthShort(lastMonth, lang)} invoice</StatTitle>
          <StatValue className="tabular-nums">{dollars(last.invoice?.amountCents ?? last.amountCents)}</StatValue>
          <StatDesc><LastMonth center={center} /></StatDesc>
        </Stat>
      </Stats>
    </Card>
  );
}

async function LastMonth({ center }: { center: RegionalCenterDetail }) {
  const { lang } = await getWords();
  const { lastMonth, last } = center.billing;
  const i = last.invoice;
  const href = `/billing/${center.id}?month=${lastMonth}`;
  if (i?.paidCents != null) return <StateLabel {...centerState(last, lang)} />;
  if (i) return <>Entered {formatShortDay(i.enteredOn)}{i.enteredBy && ` by ${i.enteredBy}`}, awaiting payment</>;
  if (!last.lines) return <>Nothing to bill</>;
  return (
    <>
      <span className="font-semibold text-error">Not entered yet</span>
      {" · "}
      <Link href={href} className="link link-primary">Open and enter</Link>
    </>
  );
}

function ServicesTable({ services }: { services: VendorService[] }) {
  return (
    <Card>
      <Table stack="xl">
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col">Vendor no.</th>
            <th scope="col">Service code</th>
            <th scope="col">Sub-code</th>
            <th scope="col">Unit</th>
            <th scope="col" className="text-right">Rate</th>
            <th scope="col">Effective</th>
          </tr>
        </thead>
        <tbody>
          {services.map((s) => (
            <tr key={s.id}>
              <th scope="row">
                <RatesDialog service={s} />
                <div className="font-normal text-secondary">{s.kind ? words.serviceLong[s.kind] : "No kind set: visits can't have a note"}</div>
              </th>
              <td data-label="Vendor no."><span className="font-mono">{s.vendorNumber}</span></td>
              <td data-label="Service code"><span className="font-mono">{s.serviceCode}</span></td>
              <td data-label="Sub-code">{s.subCode ? <span className="font-mono">{s.subCode}</span> : <span aria-label="None">—</span>}</td>
              <td data-label="Unit">{words.unit[s.unit]}</td>
              <td data-label="Rate" className="text-right">
                {s.currentRate ? <span className="font-mono">{dollars(s.currentRate.rateCents)}</span> : <Muted>None yet</Muted>}
                {s.nextRate && (
                  <div className="text-secondary">
                    {dollars(s.nextRate.rateCents)} from {formatDay(s.nextRate.effectiveFrom)}
                  </div>
                )}
              </td>
              <td data-label="Effective" className="text-secondary">
                {s.currentRate ? formatDay(s.currentRate.effectiveFrom) : <Muted>Not started</Muted>}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
