import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Breadcrumb, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { isSessionLine, type PayPeriodDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, Download, Lock, Wallet } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { dollars, formatDay, formatShortDay } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { byStaff, hasEnded, hoursText, milesText, periodLabel, periodState } from "@/lib/payroll";
import { rights } from "@/lib/rights";
import { getPayPeriod } from "../data";
import { DeleteButton, ExportButton } from "../dialogs";

export const metadata: Metadata = { title: "Pay period" };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What the period needs next, in one box above the totals. */
function StatusAlert({ p, justExported }: { p: PayPeriodDetail; justExported: boolean }) {
  if (p.status === "exported") {
    return (
      <Alert color={justExported ? "success" : undefined} variant="soft">
        {justExported ? <CircleCheck aria-hidden /> : <Lock aria-hidden />}
        <AlertContent>
          <AlertTitle>
            {justExported ? "Exported and locked" : `Exported on ${formatDay(p.exportedOn!)}${p.exportedBy ? ` by ${p.exportedBy.name}` : ""}`}
          </AlertTitle>
          <AlertDescription>
            {justExported ? "Download the file and import it in your payroll system. " : ""}
            Its lines and visits can't change. A visit from these dates approved later goes in the next period as a late line.
          </AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (!hasEnded(p, p.today)) {
    return (
      <Alert color="info" variant="soft">
        <Clock aria-hidden />
        <AlertContent>
          <AlertTitle>Open until {formatDay(p.endsOn)}</AlertTitle>
          <AlertDescription>The totals change as visits are approved. Export the period once it ends.</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  const open = p.openSessions > 0 ? ` ${plural(p.openSessions, "facility session")} ${p.openSessions === 1 ? "was" : "were"} checked into and never ended: ${p.openSessions === 1 ? "it is" : "they are"} paid once ended.` : "";
  return (
    <Alert color={p.waiting || p.openSessions ? "warning" : "info"} variant="soft">
      {p.waiting || p.openSessions ? <AlertTriangle aria-hidden /> : <Wallet aria-hidden />}
      <AlertContent>
        <AlertTitle>
          {p.waiting
            ? `${plural(p.waiting, "visit")} in this period ${p.waiting === 1 ? "is" : "are"} not approved yet`
            : p.openSessions
              ? `${plural(p.openSessions, "facility session")} in this period never ended`
              : "Ready to export"}
        </AlertTitle>
        <AlertDescription>
          {p.waiting ? (
            <>
              Approve them first if you can. <Link href="/approvals" className="link font-semibold">Go to Approvals</Link>. If you export now, they go in the next period as late lines.{open}
            </>
          ) : p.openSessions ? (
            "Ask the person to end it on their phone. If you export now, it goes in the next period as a late line once it ends."
          ) : (
            "Every visit that happened in this period is approved. Check the totals, then export and lock it."
          )}
        </AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** PAY-01, PAY-02: one pay period, by person and line, to review before it is exported. */
export default async function PayPeriodPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, raw, can] = await Promise.all([params, searchParams, rights()]);
  const { lang } = await getWords();
  const p = await getPayPeriod(id);
  if (!p) notFound();
  const label = periodLabel(p, lang);
  const people = byStaff(p.lines);
  const late = p.lines.filter((l) => l.late).length;
  const showExpenses = p.expensesCents > 0;
  const showSessions = p.sessions > 0;
  const state = periodState(p, p.today, lang);
  const open = p.status === "open";
  const summary = `${plural(p.staff, "person", "people")} · ${plural(p.visits, "visit")}${showSessions ? ` · ${plural(p.sessions, "facility session")}` : ""} · ${hoursText(p.hours)} hours · ${milesText(p.miles)} miles`;

  return (
    <article aria-labelledby="period-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">Billing</Link></li>
        <li><Link href="/billing/payroll">Payroll</Link></li>
        <li><span aria-current="page">{label}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="period-title">Pay period {label}</h1>
            <StateLabel text={state.text} tone={state.tone} />
          </div>
          <p className="text-secondary">{summary}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {open && can.payroll && <DeleteButton id={p.id} label={label} />}
          {open && can.payroll && hasEnded(p, p.today) && p.lines.length > 0 && (
            <ExportButton id={p.id} label={label} people={plural(p.staff, "person", "people")} visits={`${plural(p.visits, "visit")}${showSessions ? `, ${plural(p.sessions, "facility session")}` : ""}`} hours={`${hoursText(p.hours)} hours`} waiting={p.waiting} />
          )}
          {!open && (
            <a href={`/billing/payroll/${p.id}/file`} className="btn btn-primary" download>
              <Download aria-hidden />
              Download CSV
            </a>
          )}
        </div>
      </header>

      <StatusAlert p={p} justExported={raw.exported === "1" && !open} />

      {p.lines.length ? (
        <>
          <Card className="@container">
            <CardBody className="gap-3 pb-0">
              <Heading level={2} size={5}>By person</Heading>
            </CardBody>
            <Table stack="md">
              <caption className="sr-only">Totals per person for {label}</caption>
              <thead>
                <tr>
                  <th scope="col">Staff member</th>
                  <th scope="col" className="hidden text-end @2xl:table-cell">Days</th>
                  <th scope="col" className="text-end">Visits</th>
                  {showSessions && <th scope="col" className="text-end">Sessions</th>}
                  <th scope="col" className="text-end">Hours</th>
                  <th scope="col" className="text-end">Miles</th>
                  <th scope="col" className="text-end">Mileage</th>
                  {showExpenses && <th scope="col" className="text-end">Expenses</th>}
                </tr>
              </thead>
              <tbody>
                {people.map((s) => (
                  <tr key={s.staff.id}>
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={`/staff/${s.staff.id}`} className="link link-hover font-semibold">{s.staff.name}</Link>
                        {s.late > 0 && <span className="text-sm text-secondary">{plural(s.late, "late line")} from an earlier period</span>}
                      </span>
                    </th>
                    <td data-label="Days" className="hidden text-end tabular-nums @2xl:table-cell">{s.days}</td>
                    <td data-label="Visits" className="text-end tabular-nums">{s.visits}</td>
                    {showSessions && <td data-label="Sessions" className="text-end tabular-nums">{s.sessions}</td>}
                    <td data-label="Hours" className="text-end tabular-nums">{hoursText(s.hours)}</td>
                    <td data-label="Miles" className="text-end tabular-nums">{milesText(s.miles)}</td>
                    <td data-label="Mileage" className="text-end tabular-nums">{dollars(s.mileageCents)}</td>
                    {showExpenses && <td data-label="Expenses" className="text-end tabular-nums">{dollars(s.expensesCents)}</td>}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td data-label="Days" className="hidden @2xl:table-cell" />
                  <td data-label="Visits" className="text-end tabular-nums">{p.visits}</td>
                  {showSessions && <td data-label="Sessions" className="text-end tabular-nums">{p.sessions}</td>}
                  <td data-label="Hours" className="text-end tabular-nums">{hoursText(p.hours)}</td>
                  <td data-label="Miles" className="text-end tabular-nums">{milesText(p.miles)}</td>
                  <td data-label="Mileage" className="text-end tabular-nums">{dollars(p.mileageCents)}</td>
                  {showExpenses && <td data-label="Expenses" className="text-end tabular-nums">{dollars(p.expensesCents)}</td>}
                </tr>
              </tfoot>
            </Table>
          </Card>

          <Card className="@container">
            <CardBody className="gap-1 pb-0">
              <Heading level={2} size={5}>Lines in the file ({p.lines.length})</Heading>
              <p className="text-sm text-secondary">
                One line per person, day and pay code. The pay code is the service code for now{showSessions ? ", and FACILITY with the service for facility sessions" : ""}.
                {late > 0 && ` ${plural(late, "late line")} ${late === 1 ? "is" : "are"} from visits approved after their own period was exported.`}
              </p>
            </CardBody>
            <Table stack="lg" size="sm">
              <caption className="sr-only">Lines in the payroll file for {label}</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Staff member</th>
                  <th scope="col">Pay code</th>
                  <th scope="col" className="text-end">{showSessions ? "Visits or sessions" : "Visits"}</th>
                  <th scope="col" className="text-end">Hours</th>
                  <th scope="col" className="text-end">Miles</th>
                  <th scope="col" className="text-end">Mileage</th>
                  {showExpenses && <th scope="col" className="text-end">Expenses</th>}
                </tr>
              </thead>
              <tbody>
                {p.lines.map((l) => (
                  <tr key={`${l.staff.id}:${l.day}:${l.payCode}`}>
                    <th scope="row" className="font-normal whitespace-nowrap">
                      <span className="flex flex-wrap items-center gap-2">
                        {formatShortDay(l.day)}
                        {l.late && <Badge variant="soft" color="warning" size="sm">Late</Badge>}
                      </span>
                    </th>
                    <td data-label="Staff member">{l.staff.name}</td>
                    <td data-label="Pay code" className="font-mono">{l.payCode}</td>
                    <td data-label={isSessionLine(l) ? "Sessions" : "Visits"} className="text-end tabular-nums">{l.visits}</td>
                    <td data-label="Hours" className="text-end tabular-nums">{hoursText(l.hours)}</td>
                    <td data-label="Miles" className="text-end tabular-nums">{milesText(l.miles)}</td>
                    <td data-label="Mileage" className="text-end tabular-nums">{dollars(l.mileageCents)}</td>
                    {showExpenses && <td data-label="Expenses" className="text-end tabular-nums">{dollars(l.expensesCents)}</td>}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </>
      ) : (
        <Card>
          <CardBody>
            <p className="text-secondary">
              {open
                ? "No approved visits or ended facility sessions in this period yet. They appear here up to its last day."
                : "This period was exported with no lines."}
            </p>
          </CardBody>
        </Card>
      )}
    </article>
  );
}
