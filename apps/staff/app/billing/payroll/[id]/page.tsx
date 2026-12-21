import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Breadcrumb, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { isSessionLine, type PayPeriodDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, Download, Lock, Send } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { byStaff, hasEnded, hoursText, milesText, periodLabel, periodState } from "@/lib/payroll";
import { rights } from "@/lib/rights";
import { checkItems, PayChecklist, PeriodStats } from "../checklist";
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
  // D-108: a period that has ended shows Before you export in place of an alert.
  return null;
}

/** Lines, and people, shown before "Show all" (list cap: the period page is not a list page). */
const LINES_SHOWN = 10;

/**
 * PAY-01, PAY-02: one pay period, by person and line, to review before it is exported.
 * D-108: Before you export on top once it has ended; choosing a person in By person shows only their lines (?person=).
 */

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
  const chosen = people.find((s) => s.staff.id === raw.person) ?? null;
  const allPeople = raw.people === "all" || (chosen !== null && people.indexOf(chosen) >= LINES_SHOWN);
  const shownPeople = allPeople ? people : people.slice(0, LINES_SHOWN);
  const ended = p.status === "open" && hasEnded(p, p.today);
  const checks = ended ? checkItems({ ...p, late }, t) : [];
  const showExpenses = p.expensesCents > 0;
  const showSessions = p.sessions > 0;
  const state = periodState(p, p.today, lang, checks.filter((c) => !c.done).length);
  const open = p.status === "open";
  // The file's lines, or the chosen person's, first ten; "Show all" opens the rest in place (?lines=all), as Billing's held visits do.
  const base = `/billing/payroll/${p.id}`;
  const query = (q: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => Boolean(e[1]))).toString();
    return s ? `${base}?${s}` : base;
  };
  const keepPeople = raw.people === "all" ? "all" : undefined;
  const ownLines = chosen ? p.lines.filter((l) => l.staff.id === chosen.staff.id) : p.lines;
  const allLines = raw.lines === "all";
  const shownLines = allLines ? ownLines : ownLines.slice(0, LINES_SHOWN);
  const linesHref = `${query({ person: chosen?.staff.id, people: keepPeople, lines: allLines ? undefined : "all" })}#lines`;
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
          <p className="text-secondary">{ended ? pw.home.ended(f.date(p.endsOn)) : summary}</p>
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

      {ended && (
        <>
          <PeriodStats p={p} label={label} t={t} />
          <Card>
            <CardBody>
              <PayChecklist items={checks} t={t} id="period-checks" level={2} />
            </CardBody>
          </Card>
        </>
      )}

      {open && !ended && p.unratedMiles > 0 && (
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
            <CardBody className="gap-1 pb-0">
              <Heading level={2} size={5}>{w.byPerson}</Heading>
              <p className="text-sm text-secondary">{w.choose}</p>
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
                {shownPeople.map((s) => (
                  <tr key={s.staff.id} className={`row-link-host ${s === chosen ? "bg-primary/8 shadow-[inset_3px_0_0_var(--color-primary)]" : ""}`}>
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <Link
                          href={`${query({ person: s === chosen ? undefined : s.staff.id, people: keepPeople })}#lines`}
                          scroll={false}
                          aria-current={s === chosen ? "true" : undefined}
                          className="link link-hover font-semibold row-link"
                        >
                          {s.staff.name}
                        </Link>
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
            {people.length > LINES_SHOWN && (
              <CardBody className="pt-3">
                <Link href={query({ person: chosen?.staff.id, people: allPeople ? undefined : "all" })} scroll={false} className="link link-primary self-start text-sm font-semibold">
                  {allPeople ? t.office.billing.showFewer : w.showAllPeople(people.length)}
                </Link>
              </CardBody>
            )}
          </Card>

          <Card id="lines" className="card-table @container">
            <CardBody className="gap-1 pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <Heading level={2} size={5}>{chosen ? w.personLines(chosen.staff.name, ownLines.length) : w.lines(p.lines.length)}</Heading>
                {chosen && (
                  <Link href={`${query({ people: keepPeople })}#lines`} scroll={false} className="link link-primary text-sm font-semibold">
                    {w.everyone(p.lines.length)}
                  </Link>
                )}
              </div>
              <p className="text-sm text-secondary">
                {w.linesText(showSessions)}
                {!chosen && late > 0 && w.lateText(late)}
              </p>
            </CardBody>
            <Table size="sm" stack="xl">
              <caption className="sr-only">{w.linesCaption(label)}</caption>
              <thead>
                <tr>
                  <th scope="col">{w.date}</th>
                  {!chosen && <th scope="col">{w.member}</th>}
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
                    {!chosen && <td data-label={w.member}>{l.staff.name}</td>}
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
            {ownLines.length > LINES_SHOWN && (
              <CardBody className="pt-3">
                <Link href={linesHref} scroll={false} className="link link-primary self-start text-sm font-semibold">
                  {allLines ? t.office.billing.showFewer : w.showAllLines(ownLines.length)}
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
