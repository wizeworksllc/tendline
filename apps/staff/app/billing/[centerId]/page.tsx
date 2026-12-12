import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { StaffWords, StaffFormat } from "@tendline/i18n";
import type { Worksheet, WorksheetLineOut } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, Download, Lock, Receipt } from "@tendline/ui/icons";
import { centerState } from "@/lib/billing";
import { dollars } from "@/lib/format";
import { getWorksheet } from "../data";
import { EnterDialog, PaymentDialog } from "../dialogs";
import { HeldList } from "../held-list";
import { getWords } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.sheet.title };
}

const dayNumber = (iso: string) => Number(iso.slice(8, 10));

/** What the month needs next, in one box above the lines. */
function StatusAlert({ w, t, f }: { w: Worksheet; t: StaffWords; f: StaffFormat }) {
  const s = t.office.sheet;
  const i = w.invoice;
  const portal = w.center.shortName ?? w.center.name;
  if (i?.paidCents != null) {
    const short = i.amountCents - i.paidCents;
    return (
      <Alert color={short > 0 ? "warning" : "success"} variant="soft">
        {short > 0 ? <AlertTriangle aria-hidden /> : <CircleCheck aria-hidden />}
        <AlertContent>
          <AlertTitle>{s.paid(dollars(i.paidCents), f.dateShort(i.paidOn!), short > 0 ? dollars(short) : null)}</AlertTitle>
          <AlertDescription>
            {i.paymentNote ? `${i.paymentNote}. ` : ""}
            {s.enteredOn(f.dateShort(i.enteredOn), i.enteredBy)}. {s.locked}
          </AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (i) {
    return (
      <Alert variant="soft">
        <Lock aria-hidden />
        <AlertContent>
          <AlertTitle>{s.enteredOn(f.dateShort(i.enteredOn), i.enteredBy)}</AlertTitle>
          <AlertDescription>{s.recordWhen(portal)}</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (!w.monthOver) {
    return (
      <Alert color="info" variant="soft">
        <Clock aria-hidden />
        <AlertContent>
          <AlertTitle>{s.stillOpen(f.month(w.month))}</AlertTitle>
          <AlertDescription>{s.stillOpenText}</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (!w.lines.length) return null;
  return (
    <Alert color={w.held.length ? "warning" : "info"} variant="soft">
      {w.held.length ? <AlertTriangle aria-hidden /> : <Receipt aria-hidden />}
      <AlertContent>
        <AlertTitle>{s.ready(portal)}</AlertTitle>
        <AlertDescription>
          {w.held.length ? s.fixHeld(w.held.length) : ""}
          {s.typeLines}
        </AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** BILL-02: the days of a line, each linked to the visit behind it. eBilling asks for units by day. */
function Days({ line, t, f }: { line: WorksheetLineOut; t: StaffWords; f: StaffFormat }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums">
        {line.days.map((d) => {
          const visit = line.visits.find((v) => v.day === d.day);
          const label = `${dayNumber(d.day)}: ${f.number(d.units, 2)}`;
          return visit ? (
            <Link key={d.day} href={`/visits/${visit.id}`} className="link link-hover whitespace-nowrap" aria-label={t.office.sheet.openVisit(f.dateShort(d.day), f.units(d.units, "15min"))}>
              {label}
            </Link>
          ) : (
            <span key={d.day} className="whitespace-nowrap">{label}</span>
          );
        })}
      </span>
      {line.duplicateDays.map((d) => (
        <span key={d} className="flex items-start gap-1.5 text-sm text-warning">
          <AlertTriangle aria-hidden className="mt-0.5 size-3.5 flex-none text-warning" />
          {t.office.sheet.overlap(f.dateShort(d))}
        </span>
      ))}
    </span>
  );
}

/** BILL-01, BILL-02, BILL-05, BILL-06: one center's month, line by line, as it is typed into eBilling. */
export default async function WorksheetPage({ params, searchParams }: { params: Promise<{ centerId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ centerId }, raw] = await Promise.all([params, searchParams]);
  const { lang, t, f } = await getWords();
  const s = t.office.sheet;
  const w = await getWorksheet(centerId, raw.month);
  if (!w) notFound();
  const back = w.month === w.today.slice(0, 7) ? "/billing" : `/billing?month=${w.month}`;
  const state = centerState({ center: w.center, state: w.state, lines: w.totals.lines, held: w.held.length, units: w.totals.units, amountCents: w.totals.amountCents, invoice: w.invoice }, lang);
  const summary = s.summary(w.totals.lines, f.number(w.totals.units, 2), dollars(w.totals.amountCents));
  const canEnter = !w.invoice && w.monthOver && w.lines.length > 0;
  const month = f.month(w.month);

  return (
    <article aria-labelledby="sheet-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><Link href={back}>{f.label(month)}</Link></li>
        <li><span aria-current="page">{w.center.shortName ?? w.center.name}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 id="sheet-title">{w.center.name}</h1>
          <p className="text-secondary">{s.worksheet(month, summary)}</p>
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
          {w.lines.length > 0 && (
            <>
              {/* BILL-08: to keep, or to read from while typing it into eBilling. */}
              <a href={`/billing/${w.center.id}/file?month=${w.month}&format=xlsx`} className="btn" download aria-label={s.excel}>
                <Download aria-hidden />
                Excel
              </a>
              <a href={`/billing/${w.center.id}/file?month=${w.month}&format=pdf`} className="btn" download aria-label={s.pdf}>
                <Download aria-hidden />
                PDF
              </a>
            </>
          )}
          {canEnter && (
            <EnterDialog centerId={w.center.id} month={w.month} label={`${w.center.shortName ?? w.center.name} ${month}`} summary={summary} today={w.today} held={w.held.length} />
          )}
          {w.invoice && <PaymentDialog centerId={w.center.id} month={w.month} invoice={w.invoice} today={w.today} />}
        </div>
      </header>

      <StatusAlert w={w} t={t} f={f} />

      {!w.center.layoutChecked && !w.invoice && (
        <Alert color="warning" variant="soft">
          <AlertTriangle aria-hidden />
          <AlertContent>
            <AlertTitle>{s.notChecked(w.center.shortName ?? w.center.name)}</AlertTitle>
            <AlertDescription>
              {s.compare}{" "}
              <Link href={`/settings/regional-centers/${w.center.id}`} className="link font-semibold">{s.centerSettings}</Link>.
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {w.center.ebillingNotes && (
        <p className="text-sm text-secondary">
          <span className="font-semibold text-base-content">{s.portalNotes}</span>
          {w.center.ebillingNotes}
        </p>
      )}

      {w.lines.length ? (
        <Card className="@container">
          <Table stack="lg">
            <caption className="sr-only">{s.caption(month, state.text)}</caption>
            <thead>
              <tr>
                <th scope="col">{s.client}</th>
                <th scope="col">{s.authorization}</th>
                <th scope="col">{s.dayUnits}</th>
                <th scope="col" className="text-end">{t.office.billing.units}</th>
                <th scope="col" className="hidden text-end @4xl:table-cell">{s.rate}</th>
                <th scope="col" className="text-end">{t.office.billing.amount}</th>
              </tr>
            </thead>
            <tbody>
              {w.lines.map((l) => (
                <tr key={l.authorization.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/clients/${l.client.id}`} className="link link-hover font-semibold">
                        {l.client.lastName}, {l.client.firstName}
                      </Link>
                      <span className="text-sm text-secondary">
                        UCI <span className="font-mono">{l.client.uci ?? s.uciMissing}</span>
                      </span>
                    </span>
                  </th>
                  <td data-label={s.authorization}>
                    <span className="flex flex-col gap-0.5">
                      <span className="font-mono">{l.authorization.number}</span>
                      <span className="text-sm">{l.service.name}</span>
                      <span className="text-sm text-secondary">
                        {s.code} {l.service.serviceCode}
                        {l.service.subCode ? `-${l.service.subCode}` : ""} · {s.vendor} <span className="font-mono">{l.service.vendorNumber}</span>
                      </span>
                    </span>
                  </td>
                  <td data-label={s.dayUnits}><Days line={l} t={t} f={f} /></td>
                  <td data-label={t.office.billing.units} className="text-end tabular-nums">{f.number(l.units, 2)}</td>
                  <td data-label={s.rate} className="hidden text-end tabular-nums @4xl:table-cell">{l.rateCents !== null ? dollars(l.rateCents) : s.rateChanged}</td>
                  <td data-label={t.office.billing.amount} className="text-end font-semibold tabular-nums">{dollars(l.amountCents)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{s.total}</th>
                <td className="@max-lg:hidden" />
                <td className="@max-lg:hidden" />
                <td data-label={t.office.billing.units} className="text-end tabular-nums">{f.number(w.totals.units, 2)}</td>
                <td className="hidden @4xl:table-cell" />
                <td data-label={t.office.billing.amount} className="text-end tabular-nums">{dollars(w.totals.amountCents)}</td>
              </tr>
            </tfoot>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Receipt aria-hidden />}
              title={s.nothing(month)}
              description={w.held.length ? s.allHeld : s.noVisits}
            />
          </CardBody>
        </Card>
      )}

      {w.held.length > 0 && (
        <Card>
          <CardBody className="gap-2">
            <Heading level={2} size={5}>{t.office.billing.heldTitle(w.held.length)}</Heading>
            <HeldList items={w.held} names="full" />
          </CardBody>
        </Card>
      )}
    </article>
  );
}
