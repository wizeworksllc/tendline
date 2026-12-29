import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { MyTravel, TravelRow } from "@tendline/contracts";
import { Car, MapPin, Receipt } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, ListRows, ListTiles, SortHead } from "@/components/list-parts";
import { NoneFound } from "@/components/none-found";
import { PersonAvatar } from "@/components/person-avatar";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { monthStep } from "@/lib/days";
import { shortName } from "@/lib/format";
import { listHref } from "@/lib/index-list";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { currentUser, signedIn } from "@/lib/session";
import { PAY_SHOWS, payCents, TRAVEL_START, travelColumns, travelRows } from "@/lib/travel";
import { TimeViews } from "../../views";

export async function generateMetadata() {
  const [{ t }, me] = await Promise.all([getWords(), currentUser()]);
  return { title: me?.milesPaid === false ? t.travel.noMiles.travel : t.travel.travel };
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * EXP-05 (D-91, D-159): a month of the person's own mileage and expenses, as
 * check-in and check-out recorded them. Reading only: a visit's miles and
 * expenses change on the visit. The month is in the search bar, the tiles are what it pays (D-101).
 */
export default async function MileagePage({ searchParams }: { searchParams: Promise<{ month?: string; show?: string; sort?: string; size?: string }> }) {
  const raw = await searchParams;
  const asked = raw.month;
  const [travel, { t, terms, f }, { milesPaid }] = await Promise.all([read<MyTravel>(`/me/travel${asked && MONTH.test(asked) ? `?month=${asked}` : ""}`), getWords(), signedIn()]);
  const w = t.travel;
  const now = travel.today.slice(0, 7);
  const isNow = travel.month === now;
  const step = (month: string, by: number) => monthStep(`${month}-01`, by).slice(0, 7);
  const to = (month: string) => ({ month: month === now ? "" : month });
  const last = step(now, -1);
  const show = PAY_SHOWS.find((x) => x === raw.show) ?? "all";
  const rows = travelRows(travel.items, show, raw.sort);
  const href = (s: string) => listHref("/time/mileage", { month: isNow ? undefined : travel.month, sort: raw.sort, size: raw.size }, { show: s === "all" ? undefined : s });
  const { miles, mileageCents, expensesCents } = travel.totals;
  // D-175: a month with miles from when the agency paid for them still shows them.
  const withMiles = milesPaid || miles > 0;
  const open = (x: TravelRow) => (x.kind === "visit" ? `/visits/${x.id}` : `/sessions/${x.id}`);
  const nameOf = (x: TravelRow) => (x.kind === "visit" ? shortName(x.name) : x.name);
  const service = (x: TravelRow) => x.serviceName ?? (x.sessionService ? terms.service[x.sessionService] : null);
  const c = travelColumns(t);

  return (
    <ListSearch>
      <AppBar title={milesPaid ? w.tabs : w.noMiles.tabs} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede>{milesPaid ? `${w.lede} ${travel.rateMills === null ? w.noRateLine : w.rateLine(f.money(travel.rateMills / 10))}` : w.noMiles.lede}</PageLede>
        <IndexList
          toolbar={
            <IndexFilters
              period={{
                label: w.month,
                value: f.label(f.month(travel.month)),
                before: to(step(travel.month, -1)),
                ...(isNow ? {} : { after: to(step(travel.month, 1)), reset: { month: "" } }),
                choices: [
                  { label: w.thisMonth, changes: { month: "" }, on: isNow },
                  { label: w.lastMonth, changes: to(last), on: travel.month === last },
                ],
              }}
              filters={withMiles ? [{ key: "show", label: w.showPay, icon: "show", start: "all", options: PAY_SHOWS.map((x) => ({ value: x, label: w.pay[x] })) }] : []}
              sorts={{ columns: Object.values(c).filter((x) => withMiles || x.key !== "miles"), start: TRAVEL_START }}
            >
              <TimeViews now="travel" t={t} milesPaid={milesPaid} />
            </IndexFilters>
          }
          numbers={
            <ListTiles
              label={f.month(travel.month)}
              tiles={[
                { key: "all", label: w.pay.all, value: f.money(mileageCents + expensesCents), sub: w.payText, tone: "main", href: href("all"), on: show === "all" },
                ...(withMiles
                  ? [
                      { key: "miles", label: w.pay.miles, value: f.money(mileageCents), sub: f.miles(miles), empty: !miles, tone: "approved" as const, href: href("miles"), on: show === "miles" },
                      { key: "expenses", label: w.pay.expenses, value: f.money(expensesCents), empty: !expensesCents, tone: "step" as const, href: href("expenses"), on: show === "expenses" },
                    ]
                  : []),
              ]}
            />
          }
        >
          <ListRows
            rows={rows.map((x) => ({ id: x.id, text: [nameOf(x), service(x), f.shortDay(x.day), ...x.expenses.map((e) => `${terms.expenseCategory[e.category]} ${e.note ?? ""}`)].filter(Boolean).join(" ") }))}
            empty={travel.items.length ? <NoneFound title={t.index.noMatch} text={t.index.noMatchText} /> : <NoneFound icon={<Car aria-hidden />} title={w.none} text={milesPaid ? w.noneText : w.noMiles.noneText} />}
          >
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <SortHead column={c.work} start={TRAVEL_START} />
                    <SortHead column={c.day} start={TRAVEL_START} />
                    {withMiles && <SortHead column={c.miles} start={TRAVEL_START} />}
                    <SortHead column={c.expenses} start={TRAVEL_START} />
                    <SortHead column={c.pays} start={TRAVEL_START} />
                    <RowOpenHead label={t.index.open} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <RowShown key={x.id} id={x.id}>
                      <tr className={`row-link-host ${ROW_ROOM}`}>
                        <th scope="row" className="font-normal @max-xl:grow @max-xl:basis-[calc(100%-7rem)]">
                          <span className="flex min-w-0 items-center gap-3">
                            {x.kind === "visit" ? (
                              <PersonAvatar name={nameOf(x)} size="sm" label={false} className="flex-none" />
                            ) : (
                              <span aria-hidden className="flex size-8 flex-none items-center justify-center rounded-field bg-base-200 text-secondary">
                                <MapPin className="size-4" />
                              </span>
                            )}
                            <span className="flex min-w-0 flex-col">
                              <Link href={open(x)} className="row-link font-semibold">{nameOf(x)}</Link>
                              {service(x) && <span className="text-sm text-secondary">{service(x)}</span>}
                            </span>
                          </span>
                        </th>
                        <td data-label={w.day} className="whitespace-nowrap @max-xl:order-2">{f.label(f.shortDay(x.day))}</td>
                        {withMiles && (
                          <td data-label={w.miles} className="whitespace-nowrap tabular-nums @max-xl:order-2">
                            {!x.miles ? <span className="text-secondary">–</span> : x.mileageCents === null ? `${f.miles(x.miles)} · ${w.noRate}` : f.miles(x.miles)}
                          </td>
                        )}
                        <td data-label={w.expenses} className={`@max-xl:order-3 @max-xl:basis-full ${x.expenses.length ? "" : "@max-xl:hidden"}`}>
                          {x.expenses.length ? (
                            <ul className="flex flex-col gap-1">
                              {x.expenses.map((e) => (
                                <li key={e.id} className="flex flex-wrap items-center gap-x-2">
                                  <span>{e.note ? `${terms.expenseCategory[e.category]}: ${e.note}` : terms.expenseCategory[e.category]}</span>
                                  <span className="tabular-nums">{f.money(e.amountCents)}</span>
                                  {e.receipt && (
                                    // A second control in the row stays above the row's link (D-64).
                                    <a href={`/expenses/${e.id}/receipt`} target="_blank" rel="noopener" className="link relative z-1 inline-flex min-h-11 items-center gap-1 sm:min-h-0">
                                      <Receipt aria-hidden className="size-4" />
                                      {w.receipt}
                                    </a>
                                  )}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-secondary">–</span>
                          )}
                        </td>
                        <td className="font-semibold whitespace-nowrap tabular-nums @max-xl:order-1">{f.money(payCents(x))}</td>
                        <RowOpen />
                      </tr>
                    </RowShown>
                  ))}
                </tbody>
              </Table>
            </Card>
          </ListRows>
        </IndexList>
      </main>
    </ListSearch>
  );
}
