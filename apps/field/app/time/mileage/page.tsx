import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Stat, StatTitle, StatValue, Table } from "@wizeworks/silicaui-react";
import type { MyTravel, TravelRow } from "@tendline/contracts";
import { Car, ChevronLeft, ChevronRight, Receipt } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { AppBar, PAGE } from "@/components/app-bar";
import { monthStep } from "@/lib/days";
import { clientName } from "@/lib/format";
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
 * expenses change on the visit. On a phone each row is a card.
 */
export default async function MileagePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const asked = (await searchParams).month;
  const [travel, { t, terms, f }] = await Promise.all([read<MyTravel>(`/me/travel${asked && MONTH.test(asked) ? `?month=${asked}` : ""}`), getWords()]);
  const w = t.travel;
  const now = travel.today.slice(0, 7);
  const href = (month: string) => (month === now ? "/time/mileage" : `/time/mileage?month=${month}`);
  const step = (by: number) => monthStep(`${travel.month}-01`, by).slice(0, 7);
  const { miles, mileageCents, expensesCents } = travel.totals;
  const open = (x: TravelRow) => (x.kind === "visit" ? `/visits/${x.id}/check-out` : `/sessions/${x.id}`);

  return (
    <>
      <AppBar title={w.tabs} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <TimeTabs current="travel" t={t} />
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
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
        <Card className="card-table @container">
          {travel.items.length === 0 ? (
            <CardBody>
              <EmptyState icon={<Car aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          ) : (
            <Table size="sm" stack="xl">
              <caption className="sr-only">{`${w.travel}, ${f.month(travel.month)}`}</caption>
              <thead>
                <tr>
                  <th scope="col">{w.visit}</th>
                  <th scope="col">{w.day}</th>
                  <th scope="col">{w.miles}</th>
                  <th scope="col">{w.mileage}</th>
                  <th scope="col">{w.expenses}</th>
                </tr>
              </thead>
              <tbody>
                {travel.items.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">
                      <Link href={open(x)} className="link link-hover">{nameOf(x)}</Link>
                    </th>
                    <td data-label={w.day} className="whitespace-nowrap">{f.label(f.shortDay(x.day))}</td>
                    <td data-label={w.miles} className="whitespace-nowrap tabular-nums">{x.miles ? f.miles(x.miles) : "—"}</td>
                    <td data-label={w.mileage} className="whitespace-nowrap tabular-nums">
                      {!x.miles ? "—" : x.mileageCents === null ? <span className="text-secondary">{w.noRate}</span> : f.money(x.mileageCents)}
                    </td>
                    <td data-label={w.expenses} className={x.expenses.length ? undefined : "hidden @xl:table-cell"}>
                      {x.expenses.length === 0 ? (
                        "—"
                      ) : (
                        <ul className="flex flex-col gap-1">
                          {x.expenses.map((e) => (
                            <li key={e.id} className="flex flex-wrap items-center gap-x-2">
                              <span>{e.note ? `${terms.expenseCategory[e.category]}: ${e.note}` : terms.expenseCategory[e.category]}</span>
                              <span className="tabular-nums">{f.money(e.amountCents)}</span>
                              {e.receipt && (
                                <a href={`/expenses/${e.id}/receipt`} target="_blank" rel="noopener" aria-label={w.receipt} className="btn btn-ghost btn-square btn-sm max-sm:size-11">
                                  <Receipt aria-hidden className="size-4" />
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </main>
    </>
  );
}

/** A client as every phone screen names them, "Adrian S."; a facility in full. */
function nameOf(x: TravelRow): string {
  if (x.kind === "session") return x.name;
  const [firstName, ...rest] = x.name.split(" ");
  return clientName({ firstName: firstName!, lastName: rest.join(" ") });
}
