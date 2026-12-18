import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Breadcrumb, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { isSessionLine, type PayPeriodDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, Download, Lock, Send, Wallet } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { byStaff, hasEnded, hoursText, milesText, periodLabel, periodState } from "@/lib/payroll";
import { rights } from "@/lib/rights";
import { getPayPeriod } from "../data";
import { ExportButton, PeriodMore, PushButton } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.period.title };
}

/** What the period needs next, in one box above the totals. */
function StatusAlert({ p, justExported, t, f }: { p: PayPeriodDetail; justExported: boolean; t: StaffWords; f: StaffFormat }) {
  const w = t.office.period;
  if (p.status === "exported") {
    return (
      <Alert color={justExported ? "success" : undefined} variant="soft">
        {justExported ? <CircleCheck aria-hidden /> : <Lock aria-hidden />}
        <AlertContent>
          <AlertTitle>{justExported ? w.exportedLocked : w.exportedOn(f.date(p.exportedOn!), p.exportedBy?.name ?? null)}</AlertTitle>
          <AlertDescription>
            {justExported ? w.downloadImport : ""}
            {w.lockedText}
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
          <AlertTitle>{w.openUntil(f.date(p.endsOn))}</AlertTitle>
          <AlertDescription>{w.openUntilText}</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  const open = p.openSessions > 0 ? w.openSessions(p.openSessions) : "";
  // TIME-04: time outside visits waiting for approval, after what the visits need.
  const time =
    p.waitingTime > 0 ? (
      <>
        {w.timeWaitingLine(p.waitingTime)} <Link href="/time" className="link font-semibold">{w.goTime}</Link>.
      </>
    ) : null;
  // PTO-05: time off asked for in the period and not decided: it is paid once approved.
  const off =
    p.waitingTimeOff > 0 ? (
      <>
        {w.timeOffWaitingLine(p.waitingTimeOff)} <Link href="/time-off" className="link font-semibold">{w.goTimeOff}</Link>.
      </>
    ) : null;
  const warn = p.waiting || p.openSessions || p.waitingTime || p.waitingTimeOff;
  return (
    <Alert color={warn ? "warning" : "info"} variant="soft">
      {warn ? <AlertTriangle aria-hidden /> : <Wallet aria-hidden />}
      <AlertContent>
        <AlertTitle>{p.waiting ? w.waiting(p.waiting) : p.openSessions ? w.neverEnded(p.openSessions) : p.waitingTime ? w.timeWaiting(p.waitingTime) : p.waitingTimeOff ? w.timeOffWaiting(p.waitingTimeOff) : w.ready}</AlertTitle>
        <AlertDescription>
          {p.waiting ? (
            <>
              {w.approveFirst} <Link href="/approvals" className="link font-semibold">{w.goApprovals}</Link>. {w.lateIfNow}
              {open}
              {time}
              {off}
            </>
          ) : p.openSessions ? (
            <>
              {w.askEnd}
              {time}
              {off}
            </>
          ) : p.waitingTime ? (
            <>
              {w.approveFirst} <Link href="/time" className="link font-semibold">{w.goTime}</Link>. {w.lateIfNow}
              {off}
            </>
          ) : p.waitingTimeOff ? (
            <>
              {w.decideFirst} <Link href="/time-off" className="link font-semibold">{w.goTimeOff}</Link>. {w.lateIfNow}
            </>
          ) : (
            w.allApproved
          )}
        </AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** PAY-01, PAY-02: one pay period, by person and line, to review before it is exported. */
/** Lines shown before "Show all N lines" (list cap: the period page is not a list page). */
const LINES_SHOWN = 10;

export default async function PayPeriodPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, raw, can] = await Promise.all([params, searchParams, rights()]);
  const { lang, t, f } = await getWords();
  const w = t.office.period;
  const pw = t.office.payroll;
  const p = await getPayPeriod(id);
  if (!p) notFound();
  const label = periodLabel(p, lang);
  const people = byStaff(p.lines);
  const late = p.lines.filter((l) => l.late).length;
  const showExpenses = p.expensesCents > 0;
  const showSessions = p.sessions > 0;
  const state = periodState(p, p.today, lang);
  const open = p.status === "open";
  // The file's lines, first ten; "Show all" opens the rest in place (?lines=all), as Billing's held visits do.
  const allLines = raw.lines === "all";
  const shownLines = allLines ? p.lines : p.lines.slice(0, LINES_SHOWN);
  const linesHref = allLines ? `/billing/payroll/${p.id}#lines` : `/billing/payroll/${p.id}?lines=all#lines`;
  const summary = `${w.people(p.staff)} · ${w.visits(p.visits)}${showSessions ? ` · ${w.sessions(p.sessions)}` : ""} · ${w.hours(hoursText(p.hours))} · ${w.miles(milesText(p.miles))}`;

  return (
    <article aria-labelledby="period-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><Link href="/billing/payroll">{pw.title}</Link></li>
        <li><span aria-current="page">{label}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="period-title">{w.heading(label)}</h1>
            <StateLabel {...state} />
          </div>
          <p className="text-secondary">{summary}</p>
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
          {open && can.payroll && hasEnded(p, p.today) && p.lines.length > 0 && p.unratedMiles === 0 && (
            <ExportButton id={p.id} label={label} people={w.people(p.staff)} visits={`${w.visits(p.visits)}${showSessions ? `, ${w.sessions(p.sessions)}` : ""}`} hours={w.hours(hoursText(p.hours))} waiting={p.waiting} />
          )}
          {!open && can.payroll && p.direct && !p.pushed && p.lines.length > 0 && (
            <PushButton id={p.id} label={label} provider={p.direct.provider} people={w.people(p.staff)} hours={w.hours(hoursText(p.hours))} />
          )}
          {!open && (
            <a href={`/billing/payroll/${p.id}/file`} className={p.direct && !p.pushed ? "btn" : "btn btn-primary"} download>
              <Download aria-hidden />
              {w.download}
            </a>
          )}
          {open && can.payroll && <PeriodMore id={p.id} label={label} />}
        </div>
      </header>

      <StatusAlert p={p} justExported={raw.exported === "1" && !open} t={t} f={f} />

      {open && p.unratedMiles > 0 && (
        <Alert color="warning" variant="soft">
          <AlertTriangle aria-hidden />
          <AlertContent>
            <AlertTitle>{w.unratedTitle(milesText(p.unratedMiles))}</AlertTitle>
            <AlertDescription>
              {w.unratedText} <Link href="/settings/mileage" className="link font-semibold">{w.setRate}</Link>
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {p.pushed && (
        <Alert color="success" variant="soft">
          <Send aria-hidden />
          <AlertContent>
            <AlertTitle>{w.pushed(p.pushed.provider, f.date(p.pushed.on), p.pushed.by?.name ?? null)}</AlertTitle>
            <AlertDescription>{w.pushedRef(p.pushed.reference)}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {p.lines.length ? (
        <>
          <Card className="card-table @container">
            <CardBody className="gap-3 pb-0">
              <Heading level={2} size={5}>{w.byPerson}</Heading>
            </CardBody>
            <Table size="sm" stack="xl">
              <caption className="sr-only">{w.byPersonCaption(label)}</caption>
              <thead>
                <tr>
                  <th scope="col">{w.member}</th>
                  <th scope="col" className="hidden text-end @2xl:table-cell">{w.days}</th>
                  <th scope="col" className="text-end">{pw.visits}</th>
                  {showSessions && <th scope="col" className="text-end">{w.sessionsHead}</th>}
                  <th scope="col" className="text-end">{pw.hours}</th>
                  <th scope="col" className="text-end">{pw.miles}</th>
                  <th scope="col" className="text-end">{pw.mileage}</th>
                  {showExpenses && <th scope="col" className="text-end">{w.expenses}</th>}
                </tr>
              </thead>
              <tbody>
                {people.map((s) => (
                  <tr key={s.staff.id} className="row-link-host">
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link href={`/staff/${s.staff.id}`} className="link link-hover font-semibold row-link">{s.staff.name}</Link>
                        {s.late > 0 && <span className="text-sm text-secondary">{w.lateFrom(s.late)}</span>}
                      </span>
                    </th>
                    <td data-label={w.days} className="hidden text-end tabular-nums @2xl:table-cell">{s.days}</td>
                    <td data-label={pw.visits} className="text-end tabular-nums">{s.visits}</td>
                    {showSessions && <td data-label={w.sessionsHead} className="text-end tabular-nums">{s.sessions}</td>}
                    <td data-label={pw.hours} className="text-end tabular-nums">{hoursText(s.hours)}</td>
                    <td data-label={pw.miles} className="text-end tabular-nums">{milesText(s.miles)}</td>
                    <td data-label={pw.mileage} className="text-end tabular-nums">{s.unratedMiles > 0 ? <StateLabel text={w.noRate} tone="warning" size="sm" /> : dollars(s.mileageCents)}</td>
                    {showExpenses && <td data-label={w.expenses} className="text-end tabular-nums">{dollars(s.expensesCents)}</td>}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{w.total}</th>
                  <td data-label={w.days} className="hidden @2xl:table-cell" />
                  <td data-label={pw.visits} className="text-end tabular-nums">{p.visits}</td>
                  {showSessions && <td data-label={w.sessionsHead} className="text-end tabular-nums">{p.sessions}</td>}
                  <td data-label={pw.hours} className="text-end tabular-nums">{hoursText(p.hours)}</td>
                  <td data-label={pw.miles} className="text-end tabular-nums">{milesText(p.miles)}</td>
                  <td data-label={pw.mileage} className="text-end tabular-nums">{p.unratedMiles > 0 ? <StateLabel text={w.noRate} tone="warning" size="sm" /> : dollars(p.mileageCents)}</td>
                  {showExpenses && <td data-label={w.expenses} className="text-end tabular-nums">{dollars(p.expensesCents)}</td>}
                </tr>
              </tfoot>
            </Table>
          </Card>

          <Card id="lines" className="card-table @container">
            <CardBody className="gap-1 pb-0">
              <Heading level={2} size={5}>{w.lines(p.lines.length)}</Heading>
              <p className="text-sm text-secondary">
                {w.linesText(showSessions)}
                {late > 0 && w.lateText(late)}
              </p>
            </CardBody>
            <Table size="sm" stack="xl">
              <caption className="sr-only">{w.linesCaption(label)}</caption>
              <thead>
                <tr>
                  <th scope="col">{w.date}</th>
                  <th scope="col">{w.member}</th>
                  <th scope="col">{w.payCode}</th>
                  <th scope="col" className="text-end">{showSessions ? w.visitsOrSessions : pw.visits}</th>
                  <th scope="col" className="text-end">{pw.hours}</th>
                  <th scope="col" className="text-end">{pw.miles}</th>
                  <th scope="col" className="text-end">{pw.mileage}</th>
                  {showExpenses && <th scope="col" className="text-end">{w.expenses}</th>}
                </tr>
              </thead>
              <tbody>
                {shownLines.map((l) => (
                  <tr key={`${l.staff.id}:${l.day}:${l.payCode}`}>
                    <th scope="row" className="font-normal whitespace-nowrap">
                      <span className="flex flex-wrap items-center gap-2">
                        {f.dateShort(l.day)}
                        {l.late && <Badge variant="soft" color="warning" size="sm">{w.late}</Badge>}
                      </span>
                    </th>
                    <td data-label={w.member}>{l.staff.name}</td>
                    <td data-label={w.payCode} className="font-mono whitespace-nowrap">{l.payCode}</td>
                    <td data-label={isSessionLine(l) ? w.sessionsHead : pw.visits} className="text-end tabular-nums">{l.visits}</td>
                    <td data-label={pw.hours} className="text-end tabular-nums">{hoursText(l.hours)}</td>
                    <td data-label={pw.miles} className="text-end tabular-nums">{milesText(l.miles)}</td>
                    <td data-label={pw.mileage} className="text-end tabular-nums">{l.unratedMiles > 0 ? <StateLabel text={w.noRate} tone="warning" size="sm" /> : dollars(l.mileageCents)}</td>
                    {showExpenses && <td data-label={w.expenses} className="text-end tabular-nums">{dollars(l.expensesCents)}</td>}
                  </tr>
                ))}
              </tbody>
            </Table>
            {p.lines.length > LINES_SHOWN && (
              <CardBody className="pt-3">
                <Link href={linesHref} scroll={false} className="link link-primary self-start text-sm font-semibold">
                  {allLines ? t.office.billing.showFewer : w.showAllLines(p.lines.length)}
                </Link>
              </CardBody>
            )}
          </Card>
        </>
      ) : (
        <Card>
          <CardBody>
            <p className="text-secondary">{open ? w.noneOpen : w.noneExported}</p>
          </CardBody>
        </Card>
      )}
    </article>
  );
}
