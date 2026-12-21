import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Stat, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import { roleCan, type MyTravel, type PersonTravel, type StaffRole, type TravelRow } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { StatStrip } from "@tendline/ui/stat-strip";
import { Car } from "@tendline/ui/icons";
import { ListAndPanel, SidePanel, SidePanelHeader } from "@/components/list-and-panel";
import { StateLabel } from "@/components/state-label";
import { getPersonTravel, getTeamTravel } from "./data";
import { plusMonths, Stepper, type Words } from "./parts";

/** Trips shown in the panel before "See all". */
const TRIPS_SHOWN = 8;

type Q = { month?: string; person?: string; all?: string };
const href = (q: Q) => `/time?${new URLSearchParams(Object.entries({ tab: "miles", ...q }).filter(([, v]) => v) as [string, string][]).toString()}`;

/**
 * EXP-02, EXP-05 (D-103): a month of everyone's mileage and expenses, with the
 * changes their visit's review still has to check, and one person's trips
 * beside the list. Miles change on the visit, not here.
 */
export async function MilesTab({ q, roles, words }: { q: Q; roles: StaffRole[]; words: Words }) {
  const { lang, f } = words;
  const o = hoursWords(lang).office;
  const team = await getTeamTravel(q.month);
  const month = team.month === team.today.slice(0, 7) ? undefined : team.month;
  const picked = team.people.find((p) => p.id === q.person);
  const shown = picked ?? team.people.find((p) => p.toCheck > 0) ?? team.people[0];
  const trips = shown ? await getPersonTravel(shown.id, team.month) : null;
  const total = team.totals.mileageCents + team.totals.expensesCents;
  const settings = roleCan(roles, "settings", "read");
  const dot = <span aria-label={o.noDay} className="text-secondary">·</span>;

  const list = (
    <>
      <Stepper
        label={o.monthNav}
        title={f.label(f.month(team.month))}
        before={href({ month: plusMonths(team.month, -1) })}
        after={team.month < team.today.slice(0, 7) ? href({ month: plusMonths(team.month, 1) === team.today.slice(0, 7) ? undefined : plusMonths(team.month, 1) }) : null}
        beforeLabel={o.monthBefore}
        afterLabel={o.monthAfter}
      />
      <StatStrip label={f.label(f.month(team.month))}>
        <Stat>
          <StatTitle>{o.miles}</StatTitle>
          <StatValue className="tabular-nums">{f.number(team.totals.miles, 1)}</StatValue>
        </Stat>
        <Stat>
          <StatTitle>{o.mileage}</StatTitle>
          <StatValue className="tabular-nums">{f.money(team.totals.mileageCents)}</StatValue>
        </Stat>
        <Stat>
          <StatTitle>{o.expenses}</StatTitle>
          <StatValue className="tabular-nums">{f.money(team.totals.expensesCents)}</StatValue>
        </Stat>
        <Stat>
          <StatTitle>{o.total}</StatTitle>
          <StatValue className="tabular-nums">{f.money(total)}</StatValue>
        </Stat>
      </StatStrip>
      <p className="text-sm text-secondary">
        {team.rateMills !== null && team.rateSince ? o.rateLine(f.money(team.rateMills / 10), f.dateShort(team.rateSince)) : o.noRateLine}{" "}
        {settings && (
          <>
            <Link href="/settings/mileage" className="link link-primary">{o.changeRate}</Link>.{" "}
          </>
        )}
        {o.onVisit}
      </p>
      {team.people.length ? (
        <Card className="overflow-hidden">
          <Table size="sm" stack="md">
            <thead>
              <tr>
                <th scope="col">{o.person}</th>
                <th scope="col" className="text-end">{o.trips}</th>
                <th scope="col" className="text-end">{o.miles}</th>
                <th scope="col" className="text-end">{o.mileage}</th>
                <th scope="col" className="text-end">{o.expenses}</th>
                <th scope="col" className="text-end">{o.total}</th>
              </tr>
            </thead>
            <tbody>
              {team.people.map((p) => (
                <tr key={p.id} aria-current={p.id === shown?.id ? "true" : undefined} className={`row-link-host ${p.id === shown?.id ? "xl:bg-primary/10" : ""}`}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={href({ month, person: p.id })} scroll={false} className="row-link font-semibold whitespace-nowrap">{p.name}</Link>
                      <span className="text-sm text-secondary">{p.roles[0] ? words.terms.staffRole[p.roles[0]] : ""}</span>
                      {(p.toCheck > 0 || p.noStart) && (
                        <span className="flex flex-wrap gap-1.5 pt-1">
                          {p.toCheck > 0 && <StateLabel text={o.toCheckN(p.toCheck)} tone="warning" size="sm" />}
                          {p.noStart && <StateLabel text={o.noStart} tone="error" size="sm" />}
                        </span>
                      )}
                    </span>
                  </th>
                  <td data-label={o.trips} className="text-end tabular-nums">{p.trips}</td>
                  <td data-label={o.miles} className="text-end tabular-nums">{p.miles ? f.number(p.miles, 1) : dot}</td>
                  <td data-label={o.mileage} className="text-end tabular-nums">{p.mileageCents ? f.money(p.mileageCents) : dot}</td>
                  <td data-label={o.expenses} className="text-end tabular-nums">{f.money(p.expensesCents)}</td>
                  <td data-label={o.total} className="text-end font-semibold tabular-nums">{f.money(p.mileageCents + p.expensesCents)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-base-200">
                <th scope="row">{o.everyone}</th>
                <td data-label={o.trips} className="text-end font-semibold tabular-nums">{team.totals.trips}</td>
                <td data-label={o.miles} className="text-end font-semibold tabular-nums">{f.number(team.totals.miles, 1)}</td>
                <td data-label={o.mileage} className="text-end font-semibold tabular-nums">{f.money(team.totals.mileageCents)}</td>
                <td data-label={o.expenses} className="text-end font-semibold tabular-nums">{f.money(team.totals.expensesCents)}</td>
                <td data-label={o.total} className="text-end font-semibold tabular-nums">{f.money(total)}</td>
              </tr>
            </tfoot>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Car aria-hidden />} title={o.noTrips} description={o.noTripsText} />
          </CardBody>
        </Card>
      )}
    </>
  );
  if (!trips) return <div className="flex flex-col gap-4">{list}</div>;
  return (
    <ListAndPanel
      chosen={!!picked}
      labelledBy="trips-title"
      list={list}
      panel={
        <SidePanel back={href({ month })} backLabel={o.back}>
          <Trips travel={trips} all={q.all === "1"} allHref={href({ month, person: trips.person.id, all: "1" })} words={words} />
        </SidePanel>
      }
    />
  );
}

/** EXP-02, EXP-05: a person's month of trips by day, a changed trip with what it was changed from and why. */
export function Trips({ travel, all, allHref, words }: { travel: MyTravel | PersonTravel; all: boolean; allHref: string; words: Words }) {
  const { lang, f, terms } = words;
  const o = hoursWords(lang).office;
  const person = "person" in travel ? travel.person : null;
  const cents = (r: TravelRow) => (r.mileageCents ?? 0) + r.expenses.reduce((n, e) => n + e.amountCents, 0);
  const items = all ? travel.items : travel.items.slice(0, TRIPS_SHOWN);
  const days = [...new Set(items.map((r) => r.day))];
  const tripCount = travel.items.filter((r) => r.miles > 0).length;
  const total = travel.totals.mileageCents + travel.totals.expensesCents;
  return (
    <>
      <SidePanelHeader id="trips-title" title={person?.name ?? f.label(f.month(travel.month))}>
        <span>{o.monthLine(f.label(f.month(travel.month).split(" ")[0]!), tripCount, f.miles(travel.totals.miles), f.money(total))}</span>
        {person && <span className="text-sm text-secondary">{person.noStart ? o.noStartText : o.startsHome}</span>}
      </SidePanelHeader>
      {days.length === 0 && <p className="text-secondary">{o.noTrips}</p>}
      {days.map((day) => {
        const rows = items.filter((r) => r.day === day);
        return (
          <section key={day} aria-labelledby={`trips-${day}`} className="flex flex-col">
            <Heading id={`trips-${day}`} level={3} size={6} className="flex justify-between gap-3 border-b border-base-300 pb-2 text-sm text-secondary">
              <span>{`${f.label(f.weekday(day))}, ${f.monthDay(day)}`}</span>
              <span className="tabular-nums">{f.money(travel.items.filter((r) => r.day === day).reduce((n, r) => n + cents(r), 0))}</span>
            </Heading>
            <ul className="flex flex-col">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 border-b border-base-300 py-3 last:border-b-0">
                  <span className="flex items-start justify-between gap-3">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{r.name}</span>
                      {r.edit?.toCheck && <StateLabel text={o.toCheck} tone="warning" size="sm" />}
                    </span>
                    <span className="font-semibold tabular-nums">{f.money(cents(r))}</span>
                  </span>
                  <span className="flex justify-between gap-3 text-sm text-secondary">
                    <span>{r.serviceName ?? (r.sessionService ? terms.service[r.sessionService] : "")}</span>
                    {r.miles > 0 && <span className="whitespace-nowrap tabular-nums">{f.miles(r.miles)}</span>}
                  </span>
                  {r.expenses.map((e) => (
                    <span key={e.id} className="flex justify-between gap-3 text-sm text-secondary">
                      <span>{terms.expenseCategory[e.category]}{e.note ? ` · ${e.note}` : ""}</span>
                      <span className="tabular-nums">{f.money(e.amountCents)}</span>
                    </span>
                  ))}
                  {r.edit && (
                    <span className="flex flex-col gap-1 text-sm">
                      <span>
                        {r.edit.workedOutMiles !== null && o.changedFrom(f.miles(r.edit.workedOutMiles))}
                        {r.edit.toCheck && "flagPercent" in travel ? ` ${o.overFlag(travel.flagPercent)}` : ""}
                      </span>
                      {r.edit.reason && <span>{`“${r.edit.reason}”`}</span>}
                      {r.kind === "visit" && (
                        <Link href={r.edit.toCheck ? `/approvals?visit=${r.id}` : `/visits/${r.id}`} className="link link-primary w-fit font-semibold">{o.checkOnVisit}</Link>
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!all && travel.items.length > TRIPS_SHOWN && (
        <Link href={allHref} scroll={false} className="link link-primary w-fit font-semibold">{o.seeAllTrips(travel.items.length)}</Link>
      )}
    </>
  );
}
