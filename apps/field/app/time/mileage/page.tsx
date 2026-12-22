import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Stat, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import type { MyTravel, TravelRow } from "@tendline/contracts";
import { Car, ChevronLeft, ChevronRight, Receipt } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { AppBar, PAGE } from "@/components/app-bar";
import { monthStep } from "@/lib/days";
import { shortName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { TimeTabs } from "../tabs";

export async function generateMetadata() {
  return { title: (await getWords()).t.travel.travel };
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * EXP-05 (D-91): a month of the person's own mileage and expenses, as
 * check-in and check-out recorded them. Reading only: a visit's miles and
 * expenses change on the visit. By day, each day with what it pays (D-101).
 */
export default async function MileagePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const asked = (await searchParams).month;
  const [travel, { t, terms, f }] = await Promise.all([read<MyTravel>(`/me/travel${asked && MONTH.test(asked) ? `?month=${asked}` : ""}`), getWords()]);
  const w = t.travel;
  const now = travel.today.slice(0, 7);
  const href = (month: string) => (month === now ? "/time/mileage" : `/time/mileage?month=${month}`);
  const step = (by: number) => monthStep(`${travel.month}-01`, by).slice(0, 7);
  const { miles, mileageCents, expensesCents } = travel.totals;
  const open = (x: TravelRow) => (x.kind === "visit" ? `/visits/${x.id}/service-log` : `/sessions/${x.id}`);
  const pay = (x: TravelRow) => (x.mileageCents ?? 0) + x.expenses.reduce((n, e) => n + e.amountCents, 0);
  const days = [...new Set(travel.items.map((x) => x.day))].sort().reverse();

  return (
    <>
      <AppBar title={w.tabs} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="text-secondary">{w.lede}</p>
        <TimeTabs current="travel" t={t} />
        <nav aria-label={w.travel} className="flex items-center gap-2">
          <Link href={href(step(-1))} className="btn btn-square max-sm:size-11" aria-label={w.earlier}>
            <ChevronLeft aria-hidden className="size-4" />
          </Link>
          <Heading level={2} size={5} className="min-w-40 text-center max-sm:flex-1">{f.label(f.month(travel.month))}</Heading>
          {travel.month < now ? (
            <Link href={href(step(1))} className="btn btn-square max-sm:size-11" aria-label={w.later}>
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          ) : (
            <span aria-hidden className="size-11" />
          )}
        </nav>
        <StatStrip label={f.month(travel.month)}>
          <Stat>
            <StatTitle>{w.miles}</StatTitle>
            <StatValue className="tabular-nums">{f.miles(miles)}</StatValue>
          </Stat>
          <Stat>
            <StatTitle>{w.mileage}</StatTitle>
            <StatValue className="tabular-nums">{f.money(mileageCents)}</StatValue>
          </Stat>
          <Stat>
            <StatTitle>{w.expenses}</StatTitle>
            <StatValue className="tabular-nums">{f.money(expensesCents)}</StatValue>
          </Stat>
          <Stat>
            <StatTitle>{w.total}</StatTitle>
            <StatValue className="tabular-nums">{f.money(mileageCents + expensesCents)}</StatValue>
          </Stat>
        </StatStrip>
        <p className="text-sm text-secondary">{travel.rateMills === null ? w.noRateLine : w.rateLine(f.money(travel.rateMills / 10))}</p>
        {travel.items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Car aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            {days.map((day) => {
              const rows = travel.items.filter((x) => x.day === day);
              const name = `${f.label(f.weekday(day))}, ${f.monthDay(day)}`;
              return (
                <section key={day} aria-labelledby={`travel-${day}`}>
                  <Heading id={`travel-${day}`} level={3} size={6} className="flex justify-between gap-3 px-4 pt-4 pb-2 text-sm text-secondary md:px-5">
                    <span>{day === travel.today ? w.today(name) : name}</span>
                    <span className="tabular-nums">{f.money(rows.reduce((n, x) => n + pay(x), 0))}</span>
                  </Heading>
                  <List>
                    {rows.map((x) => (
                      <ListRow key={x.id} className="row-link-host min-h-16 items-center gap-3 border-t border-base-300 px-4 py-2.5 md:px-5">
                        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-field bg-base-200 text-secondary">
                          <Car className="size-4" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <Link href={open(x)} className="row-link font-semibold text-base-content no-underline">{x.kind === "visit" ? shortName(x.name) : x.name}</Link>
                          <span className="text-sm text-secondary">{x.serviceName ?? (x.sessionService ? terms.service[x.sessionService] : null)}</span>
                          {x.expenses.length > 0 && (
                            <ul className="flex flex-col gap-1 pt-1">
                              {x.expenses.map((e) => (
                                <li key={e.id} className="flex flex-wrap items-center gap-x-2 text-sm">
                                  <Receipt aria-hidden className="size-4 shrink-0 text-secondary" />
                                  <span>{e.note ? `${terms.expenseCategory[e.category]}: ${e.note}` : terms.expenseCategory[e.category]}</span>
                                  <span className="tabular-nums">{f.money(e.amountCents)}</span>
                                  {e.receipt && (
                                    // A second control in the row stays above the row's link (D-64).
                                    <a href={`/expenses/${e.id}/receipt`} target="_blank" rel="noopener" className="link relative z-1 inline-flex min-h-11 items-center sm:min-h-0">
                                      {w.receipt}
                                    </a>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-0.5">
                          <span className="font-semibold tabular-nums">{f.money(pay(x))}</span>
                          <span className="text-sm text-secondary tabular-nums">
                            {!x.miles ? "—" : x.mileageCents === null ? `${f.miles(x.miles)} · ${w.noRate}` : f.miles(x.miles)}
                          </span>
                        </span>
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                      </ListRow>
                    ))}
                  </List>
                </section>
              );
            })}
          </Card>
        )}
      </main>
    </>
  );
}
