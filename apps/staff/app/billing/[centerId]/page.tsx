import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { Worksheet, WorksheetLineOut } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, Download, Lock, Receipt } from "@tendline/ui/icons";
import { centerState, monthLabel, unitsText } from "@/lib/billing";
import { dollars, formatShortDay } from "@/lib/format";
import { getWorksheet } from "../data";
import { EnterDialog, PaymentDialog } from "../dialogs";
import { HeldList } from "../held-list";
import { getWords } from "@/lib/lang";

export const metadata: Metadata = { title: "Billing worksheet" };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const dayNumber = (iso: string) => Number(iso.slice(8, 10));

/** What the month needs next, in one box above the lines. */
function StatusAlert({ w }: { w: Worksheet }) {
  const i = w.invoice;
  const portal = w.center.shortName ?? w.center.name;
  if (i?.paidCents != null) {
    const short = i.amountCents - i.paidCents;
    return (
      <Alert color={short > 0 ? "warning" : "success"} variant="soft">
        {short > 0 ? <AlertTriangle aria-hidden /> : <CircleCheck aria-hidden />}
        <AlertContent>
          <AlertTitle>
            Paid {dollars(i.paidCents)} on {formatShortDay(i.paidOn!)}
            {short > 0 ? `, ${dollars(short)} short` : ""}
          </AlertTitle>
          <AlertDescription>
            {i.paymentNote ? `${i.paymentNote}. ` : ""}Entered in eBilling on {formatShortDay(i.enteredOn)}{i.enteredBy ? ` by ${i.enteredBy}` : ""}. The visits on it are locked.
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
          <AlertTitle>Entered in eBilling on {formatShortDay(i.enteredOn)}{i.enteredBy ? ` by ${i.enteredBy}` : ""}</AlertTitle>
          <AlertDescription>The visits on it are locked. Record the payment when {portal} pays.</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (!w.monthOver) {
    return (
      <Alert color="info" variant="soft">
        <Clock aria-hidden />
        <AlertContent>
          <AlertTitle>{monthLabel(w.month)} is still open</AlertTitle>
          <AlertDescription>The worksheet changes as visits are approved. Enter it in eBilling once the month ends.</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (!w.lines.length) return null;
  return (
    <Alert color={w.held.length ? "warning" : "info"} variant="soft">
      {w.held.length ? <AlertTriangle aria-hidden /> : <Receipt aria-hidden />}
      <AlertContent>
        <AlertTitle>Ready to enter in the {portal} eBilling portal</AlertTitle>
        <AlertDescription>
          {w.held.length
            ? `Fix the ${plural(w.held.length, "held visit")} below first if you can. Anything still held stays off this invoice. `
            : ""}
          Type each line in, then mark the month entered.
        </AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** BILL-02: the days of a line, each linked to the visit behind it. eBilling asks for units by day. */
function Days({ line }: { line: WorksheetLineOut }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums">
        {line.days.map((d) => {
          const visit = line.visits.find((v) => v.day === d.day);
          const label = `${dayNumber(d.day)}: ${unitsText(d.units)}`;
          return visit ? (
            <Link key={d.day} href={`/visits/${visit.id}`} className="link link-hover whitespace-nowrap" aria-label={`${formatShortDay(d.day)}, ${plural(d.units, "unit")}: open the visit`}>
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
          Two visits overlap on {formatShortDay(d)}. Check before entering.
        </span>
      ))}
    </span>
  );
}

/** BILL-01, BILL-02, BILL-05, BILL-06: one center's month, line by line, as it is typed into eBilling. */
export default async function WorksheetPage({ params, searchParams }: { params: Promise<{ centerId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ centerId }, raw] = await Promise.all([params, searchParams]);
  const { lang } = await getWords();
  const w = await getWorksheet(centerId, raw.month);
  if (!w) notFound();
  const back = w.month === w.today.slice(0, 7) ? "/billing" : `/billing?month=${w.month}`;
  const state = centerState({ center: w.center, state: w.state, lines: w.totals.lines, held: w.held.length, units: w.totals.units, amountCents: w.totals.amountCents, invoice: w.invoice }, lang);
  const summary = `${plural(w.totals.lines, "line")} · ${unitsText(w.totals.units)} units · ${dollars(w.totals.amountCents)}`;
  const canEnter = !w.invoice && w.monthOver && w.lines.length > 0;

  return (
    <article aria-labelledby="sheet-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">Billing</Link></li>
        <li><Link href={back}>{monthLabel(w.month)}</Link></li>
        <li><span aria-current="page">{w.center.shortName ?? w.center.name}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 id="sheet-title">{w.center.name}</h1>
          <p className="text-secondary">
            {monthLabel(w.month)} worksheet · {summary}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {w.lines.length > 0 && (
            <>
              {/* BILL-08: to keep, or to read from while typing it into eBilling. */}
              <a href={`/billing/${w.center.id}/file?month=${w.month}&format=xlsx`} className="btn" download aria-label="Download the worksheet as Excel">
                <Download aria-hidden />
                Excel
              </a>
              <a href={`/billing/${w.center.id}/file?month=${w.month}&format=pdf`} className="btn" download aria-label="Download the worksheet as PDF">
                <Download aria-hidden />
                PDF
              </a>
            </>
          )}
          {canEnter && (
            <EnterDialog centerId={w.center.id} month={w.month} label={`${w.center.shortName ?? w.center.name} ${monthLabel(w.month)}`} summary={summary} today={w.today} held={w.held.length} />
          )}
          {w.invoice && <PaymentDialog centerId={w.center.id} month={w.month} invoice={w.invoice} today={w.today} />}
        </div>
      </header>

      <StatusAlert w={w} />

      {!w.center.layoutChecked && !w.invoice && (
        <Alert color="warning" variant="soft">
          <AlertTriangle aria-hidden />
          <AlertContent>
            <AlertTitle>This layout is not checked against a real {w.center.shortName ?? w.center.name} invoice yet</AlertTitle>
            <AlertDescription>
              Compare it with a sample invoice from the portal, then mark it checked in{" "}
              <Link href={`/settings/regional-centers/${w.center.id}`} className="link font-semibold">Regional Center settings</Link>.
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {w.center.ebillingNotes && (
        <p className="text-sm text-secondary">
          <span className="font-semibold text-base-content">Portal notes: </span>
          {w.center.ebillingNotes}
        </p>
      )}

      {w.lines.length ? (
        <Card className="@container">
          <Table stack="lg">
            <caption className="sr-only">Lines for {monthLabel(w.month)}, {state.text}</caption>
            <thead>
              <tr>
                <th scope="col">Client</th>
                <th scope="col">Authorization</th>
                <th scope="col">Day: units</th>
                <th scope="col" className="text-end">Units</th>
                <th scope="col" className="hidden text-end @4xl:table-cell">Rate</th>
                <th scope="col" className="text-end">Amount</th>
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
                        UCI <span className="font-mono">{l.client.uci ?? "missing"}</span>
                      </span>
                    </span>
                  </th>
                  <td data-label="Authorization">
                    <span className="flex flex-col gap-0.5">
                      <span className="font-mono">{l.authorization.number}</span>
                      <span className="text-sm">{l.service.name}</span>
                      <span className="text-sm text-secondary">
                        Code {l.service.serviceCode}
                        {l.service.subCode ? `-${l.service.subCode}` : ""} · Vendor <span className="font-mono">{l.service.vendorNumber}</span>
                      </span>
                    </span>
                  </td>
                  <td data-label="Day: units"><Days line={l} /></td>
                  <td data-label="Units" className="text-end tabular-nums">{unitsText(l.units)}</td>
                  <td data-label="Rate" className="hidden text-end tabular-nums @4xl:table-cell">{l.rateCents !== null ? dollars(l.rateCents) : "Changed in month"}</td>
                  <td data-label="Amount" className="text-end font-semibold tabular-nums">{dollars(l.amountCents)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td className="max-lg:hidden" />
                <td className="max-lg:hidden" />
                <td data-label="Units" className="text-end tabular-nums">{unitsText(w.totals.units)}</td>
                <td className="hidden @4xl:table-cell" />
                <td data-label="Amount" className="text-end tabular-nums">{dollars(w.totals.amountCents)}</td>
              </tr>
            </tfoot>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Receipt aria-hidden />}
              title={`Nothing to bill for ${monthLabel(w.month)}`}
              description={w.held.length ? "Every visit this month is held. Fix them below and they move onto the worksheet." : "No approved visits for this Regional Center this month."}
            />
          </CardBody>
        </Card>
      )}

      {w.held.length > 0 && (
        <Card>
          <CardBody className="gap-2">
            <Heading level={2} size={5}>Held visits ({w.held.length})</Heading>
            <HeldList items={w.held} names="full" />
          </CardBody>
        </Card>
      )}
    </article>
  );
}
