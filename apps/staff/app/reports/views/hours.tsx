import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import { REPORT_MONTHS, type HoursReport, type HoursRow } from "@tendline/contracts";
import { ChartColumn } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { fullName } from "@/lib/clients";
import { monthShort } from "@/lib/billing";
import { hours, tenths, monthOptions, percent, reportHref, signed } from "@/lib/reports";
import type { StaffFormat, StaffWords, Terms } from "@tendline/i18n";
import { getWords } from "@/lib/lang";
import { MeterList } from "../meter-list";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

type HoursWords = StaffWords["office"]["reports"]["hours"];

const target = (id: string) => `/staff/${id}#hour-target`;

/** DASH-01, DASH-04: hours delivered against target, by region, then by person, then the person's visits. */
export async function HoursView({ r, query }: { r: HoursReport; query: Record<string, string> }) {
  const { lang, t, terms, f } = await getWords();
  const h = t.office.reports.hours;
  const current = r.today.slice(0, 7);
  const month = r.month === current ? undefined : r.month;
  const regionName = (key: string) => r.rows.find((x) => x.key === key)?.label ?? (key === "none" ? h.noRegion : key);
  const crumbs = r.person
    ? [{ label: h.allRegions, href: reportHref("hours", { month }) }, { label: r.person.region ?? h.noRegion, href: reportHref("hours", { month, region: r.region }) }]
    : r.region
      ? [{ label: h.allRegions, href: reportHref("hours", { month }) }]
      : [];
  const here = r.person ? r.person.name : r.region ? regionName(r.region) : null;
  const w = r.holidaysLowerTargets
    ? r.workingDays
    : { passed: r.workingDays.passed + r.workingDays.holidaysPassed, total: r.workingDays.total + r.workingDays.holidays };
  const days = r.monthOver ? h.daysTotal(w.total) : h.daysSoFar(w.passed, w.total);
  const n = r.workingDays.holidays;
  const holidays = !n ? "" : r.holidaysLowerTargets ? h.holidaysLower(n) : h.holidaysCount(n);
  /** "December to date" while the month runs, "November 2026" once it is over. */
  const period = r.monthOver ? f.month(r.month) : t.shared.report.monthToDate(monthShort(r.month, lang));

  return (
    <>
      <ReportHeader name="hours" title={t.office.reports.titled(h.title, period)} about={h.about(days)} exportQuery={query}>
        <RangeSelect label={t.office.reports.month} param="month" value={r.month} fallback={current} options={monthOptions(r.today, REPORT_MONTHS, lang)} />
      </ReportHeader>

      {here && (
        <Breadcrumb>
          {crumbs.map((c) => (
            <li key={c.href}><Link href={c.href}>{c.label}</Link></li>
          ))}
          <li><span aria-current="page">{here}</span></li>
        </Breadcrumb>
      )}

      {r.person ? <PersonView r={r} month={month} h={h} terms={terms} f={f} /> : <GroupView r={r} month={month} h={h} />}
      {/* How the numbers are made, under the report, so the line under the title stays one short line. */}
      {r.rows.length > 0 && <p className="-mt-2 text-sm text-secondary">{h.method(holidays)}</p>}
    </>
  );
}

function GroupView({ r, month, h }: { r: HoursReport; month: string | undefined; h: HoursWords }) {
  const people = r.region !== null;
  const href = (row: HoursRow) => (people ? reportHref("hours", { month, staff: row.key }) : reportHref("hours", { month, region: row.key }));
  if (!r.rows.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={<ChartColumn aria-hidden />}
            title={h.emptyTitle}
            description={h.emptyText}
            actions={<Link href="/staff" className="btn">{h.emptyAction}</Link>}
          />
        </CardBody>
      </Card>
    );
  }
  return (
    <>
      <Card>
        <CardBody className="gap-4">
          <MeterList
            label={people ? h.byPerson : h.byRegion}
            meters={r.rows.map((row) => ({
              key: row.key,
              label: row.label,
              href: href(row),
              value: row.hours,
              max: row.targetToDate,
              figure: row.targetToDate === null ? hours(row.hours) : `${tenths(row.hours)} / ${hours(row.targetToDate)}`,
              missing: people ? (
                <Link href={target(row.key)} className="link link-primary">{h.setTarget}</Link>
              ) : (
                h.noTargets
              ),
            }))}
          />
          <p className="text-sm text-secondary">{h.barNote}</p>
        </CardBody>
      </Card>

      <Card className="@container">
        <Table size="sm" stack="lg">
          <thead>
            <tr>
              <th scope="col">{people ? h.person : h.region}</th>
              <th scope="col" className="text-end">{h.hours}</th>
              <th scope="col" className="text-end whitespace-nowrap">{h.targetSoFar}</th>
              <th scope="col" className="text-end">{h.difference}</th>
              <th scope="col" className="hidden text-end whitespace-nowrap @2xl:table-cell">{h.monthTarget}</th>
              {!people && <th scope="col" className="text-end">{h.people}</th>}
              <th scope="col" className="text-end whitespace-nowrap">{h.verifiedVisits}</th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((row) => (
              <tr key={row.key} className="row-link-host">
                <th scope="row">
                  <Link href={href(row)} className="link link-hover font-semibold whitespace-nowrap row-link">{row.label}</Link>
                </th>
                <td data-label={h.hours} className="text-end whitespace-nowrap tabular-nums">{hours(row.hours)}</td>
                <td data-label={h.targetSoFar} className="text-end tabular-nums">
                  {row.targetToDate === null ? (
                    people ? <Link href={target(row.key)} className="btn btn-sm row-link-over whitespace-nowrap">{h.setTarget}</Link> : <span className="text-secondary">{h.noneSet}</span>
                  ) : (
                    hours(row.targetToDate)
                  )}
                </td>
                <td data-label={h.difference} className="text-end tabular-nums">{row.targetToDate === null ? "–" : signed(row.hours - row.targetToDate)}</td>
                <td data-label={h.monthTarget} className="hidden text-end tabular-nums @2xl:table-cell">{row.monthTarget === null ? "–" : hours(row.monthTarget)}</td>
                {!people && <td data-label={h.people} className="text-end tabular-nums">{row.people}</td>}
                <td data-label={h.verifiedVisits} className="text-end whitespace-nowrap tabular-nums">
                  {percent(row.verified, row.visits)}
                  <span className="text-secondary">{h.of(row.visits)}</span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {/* The API names the total in English; the words here follow the reader. */}
            <Totals row={r.totals} label={r.team ? h.teamTotal : r.region ? h.regionTotal : h.allRegions} people={people} h={h} />
          </tfoot>
        </Table>
      </Card>
    </>
  );
}

function Totals({ row, label, people, h }: { row: HoursRow; label: string; people: boolean; h: HoursWords }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td data-label={h.hours} className="text-end whitespace-nowrap tabular-nums">{hours(row.hours)}</td>
      <td data-label={h.targetSoFar} className="text-end tabular-nums">{row.targetToDate === null ? "–" : hours(row.targetToDate)}</td>
      <td data-label={h.difference} className="text-end tabular-nums">{row.targetToDate === null ? "–" : signed(row.hours - row.targetToDate)}</td>
      <td data-label={h.monthTarget} className="hidden text-end tabular-nums @2xl:table-cell">{row.monthTarget === null ? "–" : hours(row.monthTarget)}</td>
      {!people && <td data-label={h.people} className="text-end tabular-nums">{row.people}</td>}
      <td data-label={h.verifiedVisits} className="text-end tabular-nums">{percent(row.verified, row.visits)}</td>
    </tr>
  );
}

function PersonView({ r, month, h, terms, f }: { r: HoursReport; month: string | undefined; h: HoursWords; terms: Terms; f: StaffFormat }) {
  const p = r.person!;
  const t = r.totals;
  return (
    <>
      <Card>
        <Stats className="grid w-full auto-cols-fr md:grid-flow-col max-md:stats-vertical">
          <Stat>
            <StatTitle>{h.hours}</StatTitle>
            <StatValue className="tabular-nums">{hours(t.hours)}</StatValue>
            <StatDesc>
              {h.visits(t.visits)}
              {t.sessions > 0 && ` · ${h.sessions(t.sessions)}`}
            </StatDesc>
          </Stat>
          <Stat>
            <StatTitle>{h.targetSoFar}</StatTitle>
            <StatValue className="tabular-nums">{p.targetToDate === null ? "–" : hours(p.targetToDate)}</StatValue>
            <StatDesc>
              {p.monthTarget === null ? (
                <Link href={target(p.id)} className="link link-primary">{h.setTarget}</Link>
              ) : (
                <>
                  {h.forMonth(hours(p.monthTarget))}<Link href={target(p.id)} className="link link-primary">{h.change}</Link>
                </>
              )}
            </StatDesc>
          </Stat>
          <Stat>
            <StatTitle>{h.difference}</StatTitle>
            <StatValue className="tabular-nums">{p.targetToDate === null ? "–" : `${signed(t.hours - p.targetToDate)} h`}</StatValue>
            <StatDesc>{p.targetToDate === null ? h.noCompare : t.hours >= p.targetToDate ? h.atOrAbove : h.below}</StatDesc>
          </Stat>
          <Stat>
            <StatTitle>{h.verifiedVisits}</StatTitle>
            <StatValue className="tabular-nums">{percent(t.verified, t.visits)}</StatValue>
            <StatDesc>{h.passedEvery(t.verified, t.visits)}</StatDesc>
          </Stat>
        </Stats>
      </Card>

      <Card className="card-table @container">
        <CardBody className="gap-3 pb-0">
          <Heading level={3} size={5}>{h.visitsHead(r.visits.length)}</Heading>
        </CardBody>
        {r.visits.length ? (
          <Table size="sm" stack="lg">
            <thead>
              <tr>
                <th scope="col">{h.day}</th>
                <th scope="col">{h.client}</th>
                <th scope="col" className="hidden @2xl:table-cell">{h.service}</th>
                <th scope="col" className="text-end">{h.hours}</th>
                <th scope="col">{h.checks}</th>
              </tr>
            </thead>
            <tbody>
              {r.visits.map((v) => (
                <tr key={v.id} className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/visits/${v.id}`} className="link link-hover font-semibold whitespace-nowrap row-link">{f.dateShort(v.day)}</Link>
                      <span className="text-sm text-secondary">{f.clockRange(v.start, v.end)}</span>
                    </span>
                  </th>
                  <td data-label={h.client}>
                    <Link href={`/clients/${v.client.id}`} className="link link-hover whitespace-nowrap row-link-over">{fullName(v.client)}</Link>
                  </td>
                  <td data-label={h.service} className="hidden @2xl:table-cell">{v.service}</td>
                  <td data-label={h.hours} className="text-end whitespace-nowrap tabular-nums">{hours(v.hours)}</td>
                  <td data-label={h.checks}>
                    {v.verification === "flagged" ? (
                      <span className="flex flex-col items-start gap-1">
                        <StateLabel text={h.flagged} tone="warning" />
                        <span className="text-sm text-secondary">{v.flags.map((code) => terms.visitFlag[code]).join(", ")}</span>
                      </span>
                    ) : v.verification === "verified" ? (
                      <StateLabel text={h.verified} tone="ok" />
                    ) : (
                      <StateLabel text={terms.visitStatus[v.status]} tone="muted" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <p className="text-secondary">
              {h.noVisits(p.name, f.month(r.month))}{" "}
              <Link href={reportHref("hours", { month, region: r.region })} className="link link-primary">{h.backTo(p.region)}</Link>
            </p>
          </CardBody>
        )}
      </Card>

      {r.sessions.length > 0 && (
        <Card className="card-table @container">
          <CardBody className="gap-1 pb-0">
            <Heading level={3} size={5}>{h.sessionsHead(r.sessions.length)}</Heading>
            <p className="text-sm text-secondary">{h.sessionsText}</p>
          </CardBody>
          <Table size="sm" stack="lg">
            <thead>
              <tr>
                <th scope="col">{h.day}</th>
                <th scope="col">{h.facility}</th>
                <th scope="col" className="hidden @2xl:table-cell">{h.service}</th>
                <th scope="col" className="text-end">{h.hours}</th>
                <th scope="col">{h.checks}</th>
              </tr>
            </thead>
            <tbody>
              {r.sessions.map((x) => (
                <tr key={x.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="font-semibold">{f.dateShort(x.day)}</span>
                      <span className="text-sm text-secondary">{f.clockRange(x.start, x.end)}</span>
                    </span>
                  </th>
                  <td data-label={h.facility}>
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/settings/facilities/${x.facility.id}`} className="link link-hover">{x.facility.name}</Link>
                      {x.topic && <span className="text-sm text-secondary">{x.topic}</span>}
                    </span>
                  </td>
                  <td data-label={h.service} className="hidden @2xl:table-cell">{terms.service[x.service]}</td>
                  <td data-label={h.hours} className="text-end whitespace-nowrap tabular-nums">{hours(x.hours)}</td>
                  <td data-label={h.checks}>
                    {x.verification === "flagged" ? (
                      <span className="flex flex-col items-start gap-1">
                        <StateLabel text={h.flagged} tone="warning" />
                        <span className="text-sm text-secondary">{x.flags.map((code) => terms.visitFlag[code]).join(", ")}</span>
                      </span>
                    ) : (
                      <StateLabel text={h.verified} tone="ok" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
