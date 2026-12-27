import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { PORTAL_SHIFT_VIEWS, listSort, sortRows } from "@tendline/contracts";
import { initials } from "@tendline/ui";
import { CalendarDays, Search } from "@tendline/ui/icons";
import { IndexList, OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { indexToolbar } from "@tendline/i18n";
import { IndexFilters, ListRows, SortHead, ViewMenu } from "@/components/list-parts";
import { label, monthName, shortDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { addMonths, dayParam, holdsToday, monthEnd, monthStart, placeHref, type Place } from "../place";
import { RosterFrame } from "../roster-frame";
import { rosterFor } from "../roster";
import { shiftHref } from "../shift-row";
import { shiftName, shiftWhen } from "../shift-text";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.rosterTitle };
}

const SORTS = ["day", "name", "facility"] as const; // slop-ok: the columns of this one table
const START = "-day";
/** The months the bar offers, from the one shown: before and after it. */
const MONTHS_AROUND = [-2, -1, 0, 1, 2];

/**
 * PORTAL-04, D-159: a month of shifts as a table, the newest first: who, the day, the start and end ("next day" past
 * midnight), and the facility when there is more than one. Each row opens its shift (D-64). The search bar has the
 * month, the facility and the other roster views. A name typed there stays in the page. On a phone each row is a card.
 */
export default async function ShiftsListPage({ searchParams }: { searchParams: Promise<{ on?: string; sort?: string; facility?: string }> }) {
  const me = await signedIn();
  const params = await searchParams;
  const [{ lang, t }, today] = await Promise.all([words(me), readerToday()]);
  const on = dayParam(params.on) ?? today;
  const [first, last] = [monthStart(on), monthEnd(on)];
  const roster = await rosterFor(first, last);
  const place: Place = { view: "list", on };
  const name = (day: string) => label(monthName(day, lang), lang);
  const month = name(on);
  const several = roster.facilities.length > 1;
  const placeOf = (id: string) => roster.facilities.find((f) => f.id === id)?.name ?? "";
  const facility = roster.facilities.find((f) => f.id === params.facility) ?? null;
  const inMonth = roster.shifts.filter((s) => s.start.day >= first && s.start.day <= last);
  const rows = sortRows(facility ? inMonth.filter((s) => s.facilityId === facility.id) : inMonth, listSort(params.sort, SORTS, START), {
    day: (s) => `${s.start.day}T${s.start.time}`,
    name: (s) => s.name,
    facility: (s) => placeOf(s.facilityId),
  });
  const columns = {
    name: { key: "name", label: t.shiftPerson, holds: "text" },
    day: { key: "day", label: t.shiftDay, holds: "date" },
    facility: { key: "facility", label: t.shiftFacility, holds: "text" },
  } satisfies Record<(typeof SORTS)[number], SortColumn>;
  const head = (key: (typeof SORTS)[number], className?: string) => <SortHead column={columns[key]} start={START} {...(className ? { className } : {})} />;
  const to = (day: string) => ({ on: holdsToday("list", day, roster.today) ? "" : day });

  return (
    <ListSearch>
      <RosterFrame place={place} roster={roster} period={month} onNow={false} listed lang={lang} t={t}>
        <IndexList
          toolbar={
            <IndexFilters
              filters={several ? [{ key: "facility", label: t.shiftFacility, icon: "place", options: [{ value: "", label: t.allFacilities }, ...roster.facilities.map((f) => ({ value: f.id, label: f.name }))] }] : []}
              period={{
                label: t.shiftMonth,
                value: month,
                before: to(addMonths(on, -1)),
                after: to(addMonths(on, 1)),
                choices: MONTHS_AROUND.map((n) => ({ label: name(addMonths(on, n)), changes: to(addMonths(on, n)), on: n === 0 })),
                ...(holdsToday("list", on, roster.today) ? {} : { reset: { on: "" } }),
              }}
              sorts={{ columns: Object.values(columns).filter((c) => several || c.key !== "facility"), start: START }}
            >
              <ViewMenu label={t.shiftViewLabel} value={t.shiftView.list} options={PORTAL_SHIFT_VIEWS.map((v) => ({ label: t.shiftView[v], href: placeHref({ view: v, on }, roster.today), on: v === "list" }))} />
            </IndexFilters>
          }
        >
          {inMonth.length === 0 ? (
            <Card>
              <CardBody>
                <EmptyState icon={<CalendarDays aria-hidden />} title={t.noShiftsIn(month)} description={t.noShiftsText} />
              </CardBody>
            </Card>
          ) : (
            <ListRows
              rows={rows.map((s) => ({ id: s.id, text: `${s.name} ${placeOf(s.facilityId)}` }))}
              empty={
                <Card>
                  <CardBody>
                    <EmptyState icon={<Search aria-hidden />} title={t.noShiftMatch} description={t.noMatchesText} />
                  </CardBody>
                </Card>
              }
            >
              <Card className="@container">
                <Table size="sm" stack="xl" aria-label={t.monthTable(month)}>
                  <thead>
                    <tr>
                      {head("name")}
                      {head("day", "hidden @xl:table-cell")}
                      <th scope="col" className="hidden @xl:table-cell">{t.colShiftTime}</th>
                      {several && head("facility", "hidden @xl:table-cell")}
                      <OpenHead label={indexToolbar[lang].open} />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => {
                      const when = shiftWhen(s, lang, t);
                      const day = label(shortDay(s.start.day, lang), lang);
                      return (
                        <RowShown key={s.id} id={s.id}>
                          <tr className="row-link-host">
                            <th scope="row">
                              <span className="flex min-w-0 items-center gap-3">
                                <Avatar aria-hidden color="primary" size="sm" className="flex-none">{initials(null, s.name)}</Avatar>
                                <span className="min-w-0">
                                  <Link
                                    href={shiftHref(s, place)}
                                    aria-label={several ? `${shiftName(s, lang, t)}, ${placeOf(s.facilityId)}` : shiftName(s, lang, t)}
                                    className="row-link font-semibold text-base-content no-underline"
                                  >
                                    {s.name}
                                  </Link>
                                  <span className="block text-sm font-normal text-secondary @xl:hidden">
                                    {day} · {when.from} – {when.to}
                                    {several && ` · ${placeOf(s.facilityId)}`}
                                  </span>
                                </span>
                              </span>
                            </th>
                            <td className="hidden whitespace-nowrap @xl:table-cell">{day}</td>
                            <td className="hidden whitespace-nowrap tabular-nums @xl:table-cell">
                              {when.from} – {when.to}
                            </td>
                            {several && <td className="hidden @xl:table-cell">{placeOf(s.facilityId)}</td>}
                            <OpenCell />
                          </tr>
                        </RowShown>
                      );
                    })}
                  </tbody>
                </Table>
              </Card>
            </ListRows>
          )}
        </IndexList>
      </RosterFrame>
    </ListSearch>
  );
}
