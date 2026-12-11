import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Stat, StatDesc, StatTitle, StatValue, Stats, Table } from "@wizeworks/silicaui-react";
import { REPORT_MONTHS, type HoursReport, type HoursRow } from "@tendline/contracts";
import { ChartColumn } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { fullName } from "@/lib/clients";
import { formatShortDay } from "@/lib/format";
import { monthLabel, monthShort } from "@/lib/billing";
import { hours, tenths, monthOptions, percent, reportHref, signed } from "@/lib/reports";
import type { Lang } from "@tendline/i18n";
import { getWords } from "@/lib/lang";
import { clockRange } from "@/lib/visits";
import { words } from "@/lib/words";
import { MeterList } from "../meter-list";
import { RangeSelect } from "@/components/range-select";
import { ReportHeader } from "../report-header";

const target = (id: string) => `/staff/${id}#hour-target`;

/** "December to date" while the month runs, "November 2026" once it is over. */
const period = (r: HoursReport, lang: Lang) => (r.monthOver ? monthLabel(r.month) : `${monthShort(r.month, lang)} to date`);

/** DASH-01, DASH-04: hours delivered against target, by region, then by person, then the person's visits. */
export async function HoursView({ r, query }: { r: HoursReport; query: Record<string, string> }) {
  const { lang } = await getWords();
  const current = r.today.slice(0, 7);
  const month = r.month === current ? undefined : r.month;
  const regionName = (key: string) => r.rows.find((x) => x.key === key)?.label ?? (key === "none" ? "No region" : key);
  const crumbs = r.person
    ? [{ label: "All regions", href: reportHref("hours", { month }) }, { label: r.person.region ?? "No region", href: reportHref("hours", { month, region: r.region }) }]
    : r.region
      ? [{ label: "All regions", href: reportHref("hours", { month }) }]
      : [];
  const here = r.person ? r.person.name : r.region ? regionName(r.region) : null;
  const w = r.holidaysLowerTargets
    ? r.workingDays
    : { passed: r.workingDays.passed + r.workingDays.holidaysPassed, total: r.workingDays.total + r.workingDays.holidays };
  const days = r.monthOver ? `${w.total} working days` : `${w.passed} of ${w.total} working days so far`;
  const n = r.workingDays.holidays;
  const holidays = !n
    ? ""
    : r.holidaysLowerTargets
      ? ` ${n === 1 ? "A holiday lowers" : `${n} holidays lower`} the monthly targets by ${n === 1 ? "its" : "their"} share of the month.`
      : ` ${n === 1 ? "The holiday counts" : `The ${n} holidays count`} as working days.`;

  return (
    <>
      <ReportHeader
        name="hours"
        title={`Hours against target, ${period(r, lang)}`}
        about={`Hours from check-in to check-out on visits that took place and facility sessions that ended. The target is the monthly target times the share of working days passed: ${days}.${holidays}`}
        exportQuery={query}
      >
        <RangeSelect label="Month" param="month" value={r.month} fallback={current} options={monthOptions(r.today, REPORT_MONTHS, lang)} />
      </ReportHeader>

      {here && (
        <Breadcrumb>
          {crumbs.map((c) => (
            <li key={c.href}><Link href={c.href}>{c.label}</Link></li>
          ))}
          <li><span aria-current="page">{here}</span></li>
        </Breadcrumb>
      )}

      {r.person ? <PersonView r={r} month={month} /> : <GroupView r={r} month={month} />}
    </>
  );
}

function GroupView({ r, month }: { r: HoursReport; month: string | undefined }) {
  const people = r.region !== null;
  const href = (row: HoursRow) => (people ? reportHref("hours", { month, staff: row.key }) : reportHref("hours", { month, region: row.key }));
  if (!r.rows.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={<ChartColumn aria-hidden />}
            title="No consultants or BCBAs yet"
            description="Add staff with the consultant or BCBA role, and their hours appear here."
            actions={<Link href="/staff" className="btn">Go to Staff</Link>}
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
            label={people ? "Hours by person" : "Hours by region"}
            meters={r.rows.map((row) => ({
              key: row.key,
              label: row.label,
              href: href(row),
              value: row.hours,
              max: row.targetToDate,
              figure: row.targetToDate === null ? hours(row.hours) : `${tenths(row.hours)} / ${hours(row.targetToDate)}`,
              missing: people ? (
                <Link href={target(row.key)} className="link link-primary">Set a target</Link>
              ) : (
                "No targets set"
              ),
            }))}
          />
          <p className="text-sm text-secondary">Bar: hours delivered, filled to the target for the month so far.</p>
        </CardBody>
      </Card>

      <Card className="@container">
        <Table stack="lg">
          <thead>
            <tr>
              <th scope="col">{people ? "Person" : "Region"}</th>
              <th scope="col" className="text-end">Hours</th>
              <th scope="col" className="text-end">Target so far</th>
              <th scope="col" className="text-end">Difference</th>
              <th scope="col" className="hidden text-end @2xl:table-cell">Month target</th>
              {!people && <th scope="col" className="text-end">People</th>}
              <th scope="col" className="text-end">Verified visits</th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  <Link href={href(row)} className="link link-hover font-semibold">{row.label}</Link>
                </th>
                <td data-label="Hours" className="text-end tabular-nums">{hours(row.hours)}</td>
                <td data-label="Target so far" className="text-end tabular-nums">
                  {row.targetToDate === null ? (
                    people ? <Link href={target(row.key)} className="link link-primary">Set a target</Link> : <span className="text-secondary">None set</span>
                  ) : (
                    hours(row.targetToDate)
                  )}
                </td>
                <td data-label="Difference" className="text-end tabular-nums">{row.targetToDate === null ? "–" : signed(row.hours - row.targetToDate)}</td>
                <td data-label="Month target" className="hidden text-end tabular-nums @2xl:table-cell">{row.monthTarget === null ? "–" : hours(row.monthTarget)}</td>
                {!people && <td data-label="People" className="text-end tabular-nums">{row.people}</td>}
                <td data-label="Verified visits" className="text-end tabular-nums">
                  {percent(row.verified, row.visits)}
                  <span className="text-secondary"> of {row.visits}</span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <Totals row={r.totals} people={people} />
          </tfoot>
        </Table>
      </Card>
    </>
  );
}

function Totals({ row, people }: { row: HoursRow; people: boolean }) {
  return (
    <tr>
      <th scope="row">{row.label}</th>
      <td data-label="Hours" className="text-end tabular-nums">{hours(row.hours)}</td>
      <td data-label="Target so far" className="text-end tabular-nums">{row.targetToDate === null ? "–" : hours(row.targetToDate)}</td>
      <td data-label="Difference" className="text-end tabular-nums">{row.targetToDate === null ? "–" : signed(row.hours - row.targetToDate)}</td>
      <td data-label="Month target" className="hidden text-end tabular-nums @2xl:table-cell">{row.monthTarget === null ? "–" : hours(row.monthTarget)}</td>
      {!people && <td data-label="People" className="text-end tabular-nums">{row.people}</td>}
      <td data-label="Verified visits" className="text-end tabular-nums">{percent(row.verified, row.visits)}</td>
    </tr>
  );
}

function PersonView({ r, month }: { r: HoursReport; month: string | undefined }) {
  const p = r.person!;
  const t = r.totals;
  return (
    <>
      <Card>
        <Stats className="grid w-full auto-cols-fr md:grid-flow-col max-md:stats-vertical">
          <Stat>
            <StatTitle>Hours</StatTitle>
            <StatValue className="tabular-nums">{hours(t.hours)}</StatValue>
            <StatDesc>
              {t.visits === 1 ? "1 visit" : `${t.visits} visits`}
              {t.sessions > 0 && ` · ${t.sessions === 1 ? "1 facility session" : `${t.sessions} facility sessions`}`}
            </StatDesc>
          </Stat>
          <Stat>
            <StatTitle>Target so far</StatTitle>
            <StatValue className="tabular-nums">{p.targetToDate === null ? "–" : hours(p.targetToDate)}</StatValue>
            <StatDesc>
              {p.monthTarget === null ? (
                <Link href={target(p.id)} className="link link-primary">Set a target</Link>
              ) : (
                <>
                  {hours(p.monthTarget)} for the month · <Link href={target(p.id)} className="link link-primary">Change</Link>
                </>
              )}
            </StatDesc>
          </Stat>
          <Stat>
            <StatTitle>Difference</StatTitle>
            <StatValue className="tabular-nums">{p.targetToDate === null ? "–" : `${signed(t.hours - p.targetToDate)} h`}</StatValue>
            <StatDesc>{p.targetToDate === null ? "No target to compare" : t.hours >= p.targetToDate ? "At or above target" : "Below target"}</StatDesc>
          </Stat>
          <Stat>
            <StatTitle>Verified visits</StatTitle>
            <StatValue className="tabular-nums">{percent(t.verified, t.visits)}</StatValue>
            <StatDesc>{t.verified} of {t.visits} passed every check</StatDesc>
          </Stat>
        </Stats>
      </Card>

      <Card className="@container">
        <CardBody className="gap-3 pb-0">
          <Heading level={3} size={5}>Visits ({r.visits.length})</Heading>
        </CardBody>
        {r.visits.length ? (
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Client</th>
                <th scope="col" className="hidden @2xl:table-cell">Service</th>
                <th scope="col" className="text-end">Hours</th>
                <th scope="col">Checks</th>
              </tr>
            </thead>
            <tbody>
              {r.visits.map((v) => (
                <tr key={v.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/visits/${v.id}`} className="link link-hover font-semibold">{formatShortDay(v.day)}</Link>
                      <span className="text-sm text-secondary">{clockRange(v.start, v.end)}</span>
                    </span>
                  </th>
                  <td data-label="Client">
                    <Link href={`/clients/${v.client.id}`} className="link link-hover">{fullName(v.client)}</Link>
                  </td>
                  <td data-label="Service" className="hidden @2xl:table-cell">{v.service}</td>
                  <td data-label="Hours" className="text-end tabular-nums">{hours(v.hours)}</td>
                  <td data-label="Checks">
                    {v.verification === "flagged" ? (
                      <span className="flex flex-col items-start gap-1">
                        <StateLabel text="Flagged" tone="warning" />
                        <span className="text-sm text-secondary">{v.flags.map((f) => words.visitFlag[f]).join(", ")}</span>
                      </span>
                    ) : v.verification === "verified" ? (
                      <StateLabel text="Verified" tone="ok" />
                    ) : (
                      <StateLabel text={words.visitStatus[v.status]} tone="muted" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <p className="text-secondary">
              {p.name} has no visits that took place in {monthLabel(r.month)}.{" "}
              <Link href={reportHref("hours", { month, region: r.region })} className="link link-primary">Back to {p.region ?? "the region"}</Link>
            </p>
          </CardBody>
        )}
      </Card>

      {r.sessions.length > 0 && (
        <Card className="@container">
          <CardBody className="gap-1 pb-0">
            <Heading level={3} size={5}>Facility sessions ({r.sessions.length})</Heading>
            <p className="text-sm text-secondary">Training and consulting for a facility's own staff. Their hours count toward the target.</p>
          </CardBody>
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Facility</th>
                <th scope="col" className="hidden @2xl:table-cell">Service</th>
                <th scope="col" className="text-end">Hours</th>
                <th scope="col">Checks</th>
              </tr>
            </thead>
            <tbody>
              {r.sessions.map((x) => (
                <tr key={x.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="font-semibold">{formatShortDay(x.day)}</span>
                      <span className="text-sm text-secondary">{clockRange(x.start, x.end)}</span>
                    </span>
                  </th>
                  <td data-label="Facility">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/settings/facilities/${x.facility.id}`} className="link link-hover">{x.facility.name}</Link>
                      {x.topic && <span className="text-sm text-secondary">{x.topic}</span>}
                    </span>
                  </td>
                  <td data-label="Service" className="hidden @2xl:table-cell">{words.service[x.service]}</td>
                  <td data-label="Hours" className="text-end tabular-nums">{hours(x.hours)}</td>
                  <td data-label="Checks">
                    {x.verification === "flagged" ? (
                      <span className="flex flex-col items-start gap-1">
                        <StateLabel text="Flagged" tone="warning" />
                        <span className="text-sm text-secondary">{x.flags.map((code) => words.visitFlag[code]).join(", ")}</span>
                      </span>
                    ) : (
                      <StateLabel text="Verified" tone="ok" />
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
