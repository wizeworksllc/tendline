import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { listSort, roleCan, sortRows, TEAM_SORT_START, TEAM_TRAVEL_SORTS, type MyTravel, type PersonTravel, type StaffRole, type TeamTravelSort, type TravelRow } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { IndexList } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { ListTile } from "@tendline/ui/list-tiles";
import { IndexFilters, ListRows, ListTiles, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { Car } from "@tendline/ui/icons";
import { ListAndPanel, SidePanel, SidePanelHeader } from "@/components/list-and-panel";
import { StateLabel } from "@/components/state-label";
import { getPersonTravel, getTeamTravel } from "./data";
import { monthPeriod, tabFilter, travelColumns } from "./filters";
import type { Words } from "./parts";

/** The columns that say nothing where no miles are paid. */
const MILES_COLUMNS = new Set<TeamTravelSort>(["trips", "miles", "mileage"]);
/** Trips shown in the panel before "See all". */
const TRIPS_SHOWN = 8;

type Q = { month?: string; person?: string; all?: string; sort?: string; size?: string; page?: string };
const href = (q: Q) => `/time?${new URLSearchParams(Object.entries({ tab: "miles", ...q }).filter(([, v]) => v) as [string, string][]).toString()}`;

/**
 * EXP-02, EXP-05 (D-103): a month of everyone's mileage and expenses, with the
 * changes their visit's review still has to check, and one person's trips
 * beside the list. Miles change on the visit, not here. D-159: the search bar and four tiles over both.
 */
export async function MilesTab({ q, waiting, roles, words }: { q: Q; waiting: number; roles: StaffRole[]; words: Words }) {
  const { lang, f } = words;
  const o = hoursWords(lang).office;
  const team = await getTeamTravel(q.month);
  const month = team.month === team.today.slice(0, 7) ? undefined : team.month;
  const picked = team.people.find((p) => p.id === q.person);
  const place = { month, sort: q.sort, size: q.size, page: q.page };
  const people = sortRows(team.people, listSort(q.sort, TEAM_TRAVEL_SORTS, TEAM_SORT_START), {
    name: (p) => p.name,
    trips: (p) => p.trips,
    miles: (p) => p.miles,
    mileage: (p) => p.mileageCents,
    expenses: (p) => p.expensesCents,
    total: (p) => p.mileageCents + p.expensesCents,
  });
  const shown = picked ?? team.people.find((p) => p.toCheck > 0) ?? team.people[0];
  const trips = shown ? await getPersonTravel(shown.id, team.month) : null;
  // D-175: a month with miles from when the agency paid for them still shows them.
  const withMiles = team.milesPaid || team.totals.miles > 0;
  const total = team.totals.mileageCents + team.totals.expensesCents;
  const settings = roleCan(roles, "settings", "read");
  const dot = <span aria-label={o.noDay} className="text-secondary">·</span>;
  const columns = travelColumns(lang);
  const head = (key: TeamTravelSort, className?: string) => <SortHead column={columns[key]} start={TEAM_SORT_START} {...(className ? { className } : {})} />;
  const sorted = (key: string) => ({ href: href({ month, sort: `-${key}` }), on: q.sort === `-${key}` });
  // Whole dollars, so the number fits a phone's tile; the rows have the cents.
  const dollars = (cents: number) => f.money(Math.round(cents / 100) * 100).replace(/[.,]00$/, "");
  const tiles: ListTile[] = [
    { key: "total", label: o.total, value: dollars(total), sub: o.tile.people(team.people.length), tone: "main", empty: !total, href: href({ month }), on: !q.sort },
    ...(withMiles
      ? [
          { key: "miles", label: o.miles, value: f.number(team.totals.miles, 1), tone: "step" as const, empty: !team.totals.miles, ...sorted("miles") },
          { key: "mileage", label: o.mileage, value: dollars(team.totals.mileageCents), tone: "step" as const, empty: !team.totals.mileageCents, ...sorted("mileage") },
        ]
      : []),
    { key: "expenses", label: o.expenses, value: dollars(team.totals.expensesCents), tone: "step", empty: !team.totals.expensesCents, ...sorted("expenses") },
  ];
  const top = (
    <div className={`flex flex-col gap-page ${picked ? "max-xl:hidden" : ""}`}>
      <IndexFilters period={monthPeriod(team.month, team.today, words)} filters={[tabFilter(waiting, lang)]} sorts={{ columns: Object.values(columns).filter((x) => withMiles || !MILES_COLUMNS.has(x.key)), start: TEAM_SORT_START }} />
      <ListTiles label={o.tabMiles} tiles={tiles} />
    </div>
  );

  const list = (
    <>
      <p className="text-sm text-secondary">
        {!team.milesPaid ? o.milesOff : team.rateMills !== null && team.rateSince ? o.rateLine(f.money(team.rateMills / 10), f.dateShort(team.rateSince)) : o.noRateLine}{" "}
        {settings && (
          <>
            <Link href={team.milesPaid ? "/settings/mileage" : "/settings/consultant-app"} className="link link-primary">{team.milesPaid ? o.changeRate : o.changeMilesOff}</Link>.{" "}
          </>
        )}
        {o.onVisit}
      </p>
      <IndexList>
      {people.length ? (
        <ListRows rows={people.map((p) => ({ id: p.id, text: p.name }))} empty={<Card><EmptyState size="sm" title={o.noMatch} description={o.noMatchText} /></Card>}>
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                {head("name")}
                {withMiles && head("trips", "hidden text-end @3xl:table-cell")}
                {withMiles && head("miles", "text-end")}
                {withMiles && head("mileage", "hidden text-end @2xl:table-cell")}
                {head("expenses", "hidden text-end @2xl:table-cell")}
                {head("total", "text-end")}
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <RowShown key={p.id} id={p.id}>
                <tr aria-current={p.id === shown?.id ? "true" : undefined} className={`row-link-host ${p.id === shown?.id ? "xl:bg-primary/10" : ""}`}>
                  <th scope="row" className="font-normal">
                    <span className="flex items-center gap-3">
                    <PersonAvatar name={p.name} photoId={null} size="sm" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <Link href={href({ ...place, person: p.id })} scroll={false} className="row-link font-semibold whitespace-nowrap">{p.name}</Link>
                      <span className="text-sm text-secondary">{p.roles[0] ? words.terms.staffRole[p.roles[0]] : ""}</span>
                      {(p.toCheck > 0 || p.noStart) && (
                        <span className="flex flex-wrap gap-1.5 pt-1">
                          {p.toCheck > 0 && <StateLabel text={o.toCheckN(p.toCheck)} tone="warning" size="sm" />}
                          {p.noStart && <StateLabel text={o.noStart} tone="error" size="sm" />}
                        </span>
                      )}
                    </span>
                    </span>
                  </th>
                  {withMiles && (
                    <>
                      <td data-label={o.trips} className="hidden text-end tabular-nums @3xl:table-cell">{p.trips}</td>
                      <td data-label={o.miles} className="text-end tabular-nums">{p.miles ? f.number(p.miles, 1) : dot}</td>
                      <td data-label={o.mileage} className="hidden text-end tabular-nums @2xl:table-cell">{p.mileageCents ? f.money(p.mileageCents) : dot}</td>
                    </>
                  )}
                  <td data-label={o.expenses} className="hidden text-end tabular-nums @2xl:table-cell">{f.money(p.expensesCents)}</td>
                  <td data-label={o.total} className="text-end font-semibold tabular-nums">{f.money(p.mileageCents + p.expensesCents)}</td>
                </tr>
                </RowShown>
              ))}
            </tbody>
          </Table>
        </Card>
        </ListRows>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Car aria-hidden />} title={o.noTrips} description={o.noTripsText} />
          </CardBody>
        </Card>
      )}
      </IndexList>
    </>
  );
  if (!trips) return <div className="flex flex-col gap-page">{top}<div className="flex flex-col gap-3">{list}</div></div>;
  return (
    <div className="flex flex-col gap-page">
    {top}
    <ListAndPanel
      chosen={!!picked}
      labelledBy="trips-title"
      list={list}
      panel={
        <SidePanel back={href(place)} backLabel={o.back}>
          <Trips travel={trips} all={q.all === "1"} allHref={href({ ...place, person: trips.person.id, all: "1" })} words={words} />
        </SidePanel>
      }
    />
    </div>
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
                        <Link href={`/visits/${r.id}`} className="link link-primary w-fit font-semibold">{o.checkOnVisit}</Link>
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
