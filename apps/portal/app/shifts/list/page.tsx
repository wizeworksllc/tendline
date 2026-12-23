import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Input, Table } from "@wizeworks/silicaui-react";
import { CalendarDays, Search } from "@tendline/ui/icons";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { Pager } from "@/components/pager";
import { label, monthName, shortDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { dayParam, monthEnd, monthStart, placeHref, type Place } from "../place";
import { RosterFrame } from "../roster-frame";
import { rosterFor } from "../roster";
import { shiftHref } from "../shift-row";
import { shiftName, shiftWhen } from "../shift-text";
import { IndexList } from "@tendline/ui/index-parts";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.rosterTitle };
}

const PAGE_SIZE = 25;

/**
 * PORTAL-04: a month of shifts as a table, in time order: who, the day, the start and end ("next day" past midnight),
 * and the facility when there is more than one. Each row opens its shift (D-64). The search by name sits above the
 * card at the right ("Search on list pages", layout.md); staff names are not about residents, so it can live in the
 * address. 25 rows a page. On a phone each row is a card: the name, then the day and the times.
 */
export default async function ShiftsListPage({ searchParams }: { searchParams: Promise<{ on?: string; q?: string; page?: string }> }) {
  const me = await signedIn();
  const params = await searchParams;
  const [{ lang, t }, today] = await Promise.all([words(me), readerToday()]);
  const on = dayParam(params.on) ?? today;
  const q = params.q?.trim().slice(0, 80) ?? "";
  const [first, last] = [monthStart(on), monthEnd(on)];
  const roster = await rosterFor(first, last);
  const place: Place = { view: "list", on, q: q || undefined };
  const month = label(monthName(on, lang), lang);
  const several = roster.facilities.length > 1;
  const placeOf = (id: string) => roster.facilities.find((f) => f.id === id)?.name ?? "";
  const inMonth = roster.shifts.filter((s) => s.start.day >= first && s.start.day <= last);
  const needles = q.toLocaleLowerCase(lang).split(/\s+/).filter(Boolean);
  const shown = needles.length ? inMonth.filter((s) => needles.every((w) => s.name.toLocaleLowerCase(lang).includes(w))) : inMonth;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(params.page) || 1));
  const rows = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <RosterFrame place={place} roster={roster} period={month} onNow={false} lang={lang} t={t}>
      {inMonth.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState icon={<CalendarDays aria-hidden />} title={t.noShiftsIn(month)} description={t.noShiftsText} />
          </CardBody>
        </Card>
      ) : (
        <IndexList
          toolbar={
            <ListToolbar start={<p className="text-sm text-secondary md:text-base">{t.listCount(shown.length, month)}</p>}>
              <form role="search" action="/shifts/list" className="relative w-full sm:w-72">
                {on !== roster.today && <input type="hidden" name="on" value={on} />}
                <label htmlFor="shift-q" className="sr-only">{t.listSearch}</label>
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
                <Input id="shift-q" name="q" type="search" defaultValue={q} placeholder={t.listSearch} className="w-full pl-9" enterKeyHint="search" />
              </form>
            </ListToolbar>
          }
        >
          {shown.length === 0 ? (
            <Card>
              <CardBody>
                <EmptyState
                  icon={<Search aria-hidden />}
                  title={t.noShiftMatch(q)}
                  description={t.noMatchesText}
                  actions={
                    <Link href={placeHref({ view: "list", on }, roster.today)} className="btn">
                      {t.clearSearch}
                    </Link>
                  }
                />
              </CardBody>
            </Card>
          ) : (
            <>
              <Card className="@container">
                <Table size="sm" stack="xl" aria-label={t.monthTable(month)}>
                  <thead>
                    <tr>
                      <th scope="col">{t.shiftPerson}</th>
                      <th scope="col" className="hidden @xl:table-cell">{t.shiftDay}</th>
                      <th scope="col" className="hidden @xl:table-cell">{t.colShiftTime}</th>
                      {several && <th scope="col" className="hidden @xl:table-cell">{t.shiftFacility}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => {
                      const when = shiftWhen(s, lang, t);
                      const day = label(shortDay(s.start.day, lang), lang);
                      return (
                        <tr key={s.id} className="row-link-host">
                          <th scope="row">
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
                          </th>
                          <td className="hidden whitespace-nowrap @xl:table-cell">{day}</td>
                          <td className="hidden whitespace-nowrap tabular-nums @xl:table-cell">
                            {when.from} – {when.to}
                          </td>
                          {several && <td className="hidden @xl:table-cell">{placeOf(s.facilityId)}</td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </Card>
              <Pager page={page} pageSize={PAGE_SIZE} total={shown.length} lang={lang} />
            </>
          )}
        </IndexList>
      )}
    </RosterFrame>
  );
}
