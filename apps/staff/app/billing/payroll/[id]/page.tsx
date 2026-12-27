import { ArrivalToast } from "@tendline/ui/alerts";
import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertContent, AlertDescription, AlertTitle, Badge, Card, CardBody, Table } from "@wizeworks/silicaui-react";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { isSessionLine, listSort, PAY_LINE_SORTS, PAY_LINE_SORT_START, sortRows, type PayLineSort, type PayPeriodDetail } from "@tendline/contracts";
import { Clock, Download, Lock, Send } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { ListRows, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { PageCrumbs, RecordHeader, RecordSection } from "@/components/record-parts";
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
function StatusAlert({ p, t, f }: { p: PayPeriodDetail; t: StaffWords; f: StaffFormat }) {
  const w = t.office.period;
  if (p.status === "exported") {
    return (
      <PageNote icon={<Lock aria-hidden />}>
        <AlertContent>
          <AlertTitle>{w.exportedOn(f.date(p.exportedOn!), p.exportedBy?.name ?? null)}</AlertTitle>
          <AlertDescription>{w.lockedText}</AlertDescription>
        </AlertContent>
      </PageNote>
    );
  }
  if (!hasEnded(p, p.today)) {
    return (
      <PageNote color="info" icon={<Clock aria-hidden />}>
        <AlertContent>
          <AlertTitle>{w.openUntil(f.date(p.endsOn))}</AlertTitle>
          <AlertDescription>{w.openUntilText}</AlertDescription>
        </AlertContent>
      </PageNote>
    );
  }
  // D-108: a period that has ended shows Before you export in place of an alert.
  return null;
}

/** People shown before "Show all" (list cap: the period page is not a list page). */
const PEOPLE_SHOWN = 10;
/** At a middle width the pay code is under the date, for it has no room of its own. */
const MIDDLE = "@xl:@max-4xl:hidden";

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
  const allPeople = raw.people === "all" || (chosen !== null && people.indexOf(chosen) >= PEOPLE_SHOWN);
  const shownPeople = allPeople ? people : people.slice(0, PEOPLE_SHOWN);
  const ended = p.status === "open" && hasEnded(p, p.today);
  const checks = ended ? checkItems({ ...p, late }, t) : [];
  const showExpenses = p.expensesCents > 0;
  const showSessions = p.sessions > 0;
  const state = periodState(p, p.today, lang, checks.filter((c) => !c.done).length);
  const open = p.status === "open";
  const avatar = (name: string) => (
    <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
      <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
      <span className="truncate">{name}</span>
    </span>
  );
  const base = `/billing/payroll/${p.id}`;
  const query = (q: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => Boolean(e[1]))).toString();
    return s ? `${base}?${s}` : base;
  };
  const keepPeople = raw.people === "all" ? "all" : undefined;
  const ownLines = chosen ? p.lines.filter((l) => l.staff.id === chosen.staff.id) : p.lines;
  // D-161: the file's lines, or the chosen person's, sort by a column's name and have pages of ten.
  const lines = sortRows(ownLines, listSort(raw.sort, PAY_LINE_SORTS, PAY_LINE_SORT_START), {
    date: (l) => l.day,
    member: (l) => l.staff.name,
    code: (l) => l.payCode,
    visits: (l) => l.visits,
    hours: (l) => l.hours,
    miles: (l) => l.miles,
    mileage: (l) => l.mileageCents,
    expenses: (l) => l.expensesCents,
  });
  const lineHead = (key: PayLineSort, label: string, holds: SortColumn["holds"]) => <SortHead column={{ key, label, holds }} start={PAY_LINE_SORT_START} {...(holds === "number" ? { className: "text-end" } : key === "code" ? { className: MIDDLE } : {})} />;
  const lineId = (l: (typeof ownLines)[number]) => `${l.staff.id}:${l.day}:${l.payCode}`;
  const summary = `${w.people(p.staff)} · ${w.visits(p.visits)}${showSessions ? ` · ${w.sessions(p.sessions)}` : ""} · ${w.hours(hoursText(p.hours))} · ${w.miles(milesText(p.miles))}`;

  return (
    <article aria-labelledby="period-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.office.billing.title, href: "/billing" }, { label: pw.title, href: "/billing/payroll" }, { label }]} />

      {/* D-131: the record header; the two tables take the full width, so there is no side column. */}
      <RecordHeader
        titleId="period-title"
        title={w.heading(label)}
        badge={<StateLabel {...state} />}
        facts={ended ? pw.home.ended(f.date(p.endsOn)) : summary}
        actions={
          <>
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
          </>
        }
      />

      {raw.exported === "1" && !open && p.status === "exported" && <ArrivalToast params={["exported"]} title={w.exportedLocked} text={w.downloadImport.trim()} />}
      <StatusAlert p={p} t={t} f={f} />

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
        <PageNote color="warning">
          <AlertContent>
            <AlertTitle>{w.unratedTitle(milesText(p.unratedMiles))}</AlertTitle>
            <AlertDescription>
              {w.unratedText} <Link href="/settings/mileage" className="link font-semibold">{w.setRate}</Link>
            </AlertDescription>
          </AlertContent>
        </PageNote>
      )}

      {p.pushed && (
        <PageNote color="success" icon={<Send aria-hidden />}>
          <AlertContent>
            <AlertTitle>{w.pushed(p.pushed.provider, f.date(p.pushed.on), p.pushed.by?.name ?? null)}</AlertTitle>
            <AlertDescription>{w.pushedRef(p.pushed.reference)}</AlertDescription>
          </AlertContent>
        </PageNote>
      )}

      {p.lines.length ? (
        <>
          <RecordSection id="people" title={w.byPerson} card={false}>
            <p className="text-sm text-secondary">{w.choose}</p>
            <Card className="@container">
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
                        <span className="flex items-center gap-3">
                          <PersonAvatar name={s.staff.name} photoId={null} size="sm" label={false} className="flex-none" />
                          <span className="flex flex-col gap-0.5">
                            <Link
                              href={`${query({ person: s === chosen ? undefined : s.staff.id, people: keepPeople })}#lines`}
                              scroll={false}
                              aria-current={s === chosen ? "true" : undefined}
                              className="row-link font-semibold"
                            >
                              {s.staff.name}
                            </Link>
                            {s.late > 0 && <span className="text-sm text-secondary">{w.lateFrom(s.late)}</span>}
                          </span>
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
              {people.length > PEOPLE_SHOWN && (
                <CardBody className="pt-3">
                  <Link href={query({ person: chosen?.staff.id, people: allPeople ? undefined : "all" })} scroll={false} className="link link-primary self-start text-sm font-semibold">
                    {allPeople ? t.office.billing.showFewer : w.showAllPeople(people.length)}
                  </Link>
                </CardBody>
              )}
            </Card>
          </RecordSection>

          <RecordSection
            id="lines"
            title={chosen ? w.personLines(chosen.staff.name, ownLines.length) : w.lines(p.lines.length)}
            card={false}
            all={chosen ? { href: `${query({ people: keepPeople })}#lines`, label: w.everyone(p.lines.length) } : null}
          >
            <p className="text-sm text-secondary">
              {w.linesText(showSessions)}
              {!chosen && late > 0 && w.lateText(late)}
            </p>
            <ListSearch>
              <IndexList>
                <ListRows rows={lines.map((l) => ({ id: lineId(l), text: "" }))} empty={null}>
                  <Card className="@container">
                    <Table size="sm" stack="xl">
                      <caption className="sr-only">{w.linesCaption(label)}</caption>
                      <thead>
                        <tr>
                          {lineHead("date", w.date, "date")}
                          {!chosen && lineHead("member", w.member, "text")}
                          {lineHead("code", w.payCode, "text")}
                          {lineHead("visits", showSessions ? w.visitsOrSessions : pw.visits, "number")}
                          {lineHead("hours", pw.hours, "number")}
                          {lineHead("miles", pw.miles, "number")}
                          {lineHead("mileage", pw.mileage, "number")}
                          {showExpenses && lineHead("expenses", w.expenses, "number")}
                        </tr>
                      </thead>
                      <tbody>
                        {lines.map((l) => (
                          <RowShown key={lineId(l)} id={lineId(l)}>
                            <tr>
                              <th scope="row" className="font-normal whitespace-nowrap">
                                <span className="flex flex-wrap items-center gap-2">
                                  {f.dateShort(l.day)}
                                  {l.late && <Badge variant="soft" color="warning" size="sm">{w.late}</Badge>}
                                </span>
                                <span className="hidden font-mono text-sm text-secondary @xl:@max-4xl:block">{l.payCode}</span>
                              </th>
                              {!chosen && <td data-label={w.member} className="@xl:@max-4xl:max-w-40">{avatar(l.staff.name)}</td>}
                              <td data-label={w.payCode} className={`font-mono whitespace-nowrap ${MIDDLE}`}>{l.payCode}</td>
                              <td data-label={isSessionLine(l) ? w.sessionsHead : pw.visits} className="text-end tabular-nums">{l.visits}</td>
                              <td data-label={pw.hours} className="text-end tabular-nums">{hoursText(l.hours)}</td>
                              <td data-label={pw.miles} className="text-end tabular-nums">{milesText(l.miles)}</td>
                              <td data-label={pw.mileage} className="text-end tabular-nums">{l.unratedMiles > 0 ? <StateLabel text={w.noRate} tone="warning" size="sm" /> : dollars(l.mileageCents)}</td>
                              {showExpenses && <td data-label={w.expenses} className="text-end tabular-nums">{dollars(l.expensesCents)}</td>}
                            </tr>
                          </RowShown>
                        ))}
                      </tbody>
                    </Table>
                  </Card>
                </ListRows>
              </IndexList>
            </ListSearch>
          </RecordSection>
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
