import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { PRIVATE_INVOICE_VIEWS, listSort, sortRows } from "@tendline/contracts";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { IndexFilters, ListRows, ListTiles, SortHead } from "@/components/list-parts";
import { Building2, Receipt, Users } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { HomePanel, HomePanels, HomeTodo, PANEL_ROWS, todoAll, todoFrom } from "@/components/home-parts";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { dollars, tileDollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { BASE, invoiceName, invoiceState } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getPrivatePay } from "./data";
import { NewInvoiceDialog, PaymentDialog } from "./dialogs";
import { payTodo, unbilledTotal } from "./home";
import { UnbilledList } from "./unbilled-list";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.privatePay.title };
}

/**
 * BILL-07, VISIT-10 (D-109): the Private pay home. To do on top, the numbers,
 * finished sessions nobody billed, then every invoice by state, the most
 * overdue first.
 * D-132: the home page standard. The invoices keep their list here: no other
 * page has them. D-159: the search bar, sorting and pages of every list; Overdue
 * is a part of the open ones.
 */
const SORTS = ["invoice", "customer", "issued", "amount", "late"] as const; // slop-ok: the columns of this one table
type InvoiceSort = (typeof SORTS)[number];
const SORT_START = "-late";

export default async function PrivatePayPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can] = await Promise.all([searchParams, rights()]);
  const { lang, t, terms, f } = await getWords();
  const w = t.office.privatePay;
  const lateOnly = raw.view === "overdue";
  const p = await getPrivatePay(lateOnly ? "open" : raw.view);
  // To do and the numbers count the open invoices, whichever tab shows.
  const open = p.view === "open" ? p.invoices : (await getPrivatePay()).invoices;
  const owed = open.filter((i) => i.owedCents > 0);
  const late = owed.filter((i) => i.overdue);
  const overdue = p.view === "open" ? late.length : 0;
  const todo = payTodo(p, open, { bill: can.billing }, lang);
  const unbilled = unbilledTotal(p);
  const total = p.counts.open + p.counts.paid + p.counts.void;
  const href = (v: string) => `${BASE}${v === "open" ? "" : `?view=${v}`}#invoices`;
  // The API gives the most overdue first; the sort keeps that order between two that are the same.
  const rows = sortRows(lateOnly ? late : p.invoices, listSort(raw.sort, SORTS, SORT_START), {
    invoice: (i) => i.number,
    customer: (i) => i.customer.name,
    issued: (i) => i.issuedOn,
    amount: (i) => (i.owedCents > 0 ? i.owedCents : i.amountCents),
    late: (i) => i.daysLate,
  });
  const columns: Record<InvoiceSort, SortColumn<InvoiceSort>> = {
    invoice: { key: "invoice", label: w.invoice, holds: "number" },
    customer: { key: "customer", label: w.customer, holds: "text" },
    issued: { key: "issued", label: w.issued, holds: "date" },
    amount: { key: "amount", label: p.view === "open" ? w.owed : t.office.billing.amount, holds: "number" },
    late: { key: "late", label: t.office.billing.status, holds: "wait" },
  };
  const head = (key: InvoiceSort, className?: string) => <SortHead column={columns[key]} start={SORT_START} {...(className ? { className } : {})} />;
  const here = { view: raw.view, unbilled: raw.unbilled };
  const allUnbilled = raw.unbilled === "all";
  const unbilledHref = `${BASE}?${new URLSearchParams(Object.entries({ view: raw.view, unbilled: "all" }).filter((e): e is [string, string] => !!e[1]))}#not-billed`;

  const actions = (
    <>
      <Link href={`${BASE}/customers`} className="btn">
        <Building2 aria-hidden />
        {w.customers}
      </Link>
      {can.billing && p.customers.length > 0 && <NewInvoiceDialog customers={p.customers} />}
    </>
  );

  return (
    <div className="flex flex-col gap-page">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
      <PageHeader title={w.title} description={w.text} actions={actions} />

      <HomeTodo
        items={todoFrom(todo, (x) => (x.key.startsWith("overdue-") ? "error" : x.key === "unbilled" ? "warning" : "waiting"))}
        total={todo.length}
        allHref={todoAll(BASE, here)}
        expanded={raw.todo === "all"}
        words={t.shared.home}
      />

      {(total > 0 || unbilled.sessions > 0) && (
        // D-132, D-159: each number opens the list it counts.
        <ListTiles
          label={w.money}
          tiles={[
            { key: "open", label: w.waiting, value: tileDollars(p.openCents), sub: t.office.billing.home.invoices(owed.length), tone: "main", href: href("open"), on: p.view === "open" && !lateOnly },
            { key: "overdue", label: w.overdue, value: tileDollars(p.overdueCents), sub: late.length ? t.office.billing.home.invoices(late.length) : w.nothingPastDue, tone: "over", empty: !p.overdueCents, href: href("overdue"), on: lateOnly },
            { key: "unbilled", label: w.notBilled, value: tileDollars(unbilled.cents), sub: w.sessions(unbilled.sessions), tone: "short", empty: !unbilled.sessions, href: p.unbilled.length ? "#not-billed" : `${BASE}/customers?sort=-work` },
            { key: "paid", label: w.paidIn(monthShort(p.today.slice(0, 7), lang)), value: tileDollars(p.paidThisMonth.cents), sub: w.payments(p.paidThisMonth.payments), tone: "approved", empty: !p.paidThisMonth.cents, href: href("paid"), on: p.view === "paid" },
          ]}
        />
      )}

      {p.unbilled.length > 0 && (
        <HomePanels>
          <HomePanel
            id="not-billed"
            title={w.notBilled}
            icon={<Users />}
            count={p.unbilled.length}
            all={!allUnbilled && p.unbilled.length > PANEL_ROWS ? { href: unbilledHref, label: t.shared.home.seeAll(p.unbilled.length) } : null}
          >
            <UnbilledList rows={allUnbilled ? p.unbilled : p.unbilled.slice(0, PANEL_ROWS)} canBill={can.billing} />
          </HomePanel>
        </HomePanels>
      )}

      {total > 0 ? (
        <ListSearch>
          <section id="invoices" aria-labelledby="invoices-title" className="flex scroll-mt-6 flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Heading level={2} size={5} id="invoices-title">{w.invoices}</Heading>
            <p className="text-sm text-secondary">{w.invoicesText}</p>
          </div>
          <IndexList
            toolbar={
              <IndexFilters
                find="findInvoice"
                filters={[
                  {
                    key: "view",
                    label: t.office.billing.status,
                    icon: "status",
                    start: "open",
                    options: PRIVATE_INVOICE_VIEWS.flatMap((v) => [
                      { value: v, label: terms.privateInvoiceView[v], count: p.counts[v] },
                      ...(v === "open" ? [{ value: "overdue", label: w.overdue, count: late.length }] : []),
                    ]),
                  },
                ]}
                sorts={{ columns: Object.values(columns), start: SORT_START }}
              />
            }
          >
          {rows.length ? (
            <ListRows
              rows={rows.map((i) => ({ id: i.id, text: `${invoiceName(i, lang)} ${i.customer.name} ${i.memo ?? ""}` }))}
              empty={<Card><CardBody><EmptyState size="sm" title={w.noMatch} description={w.noMatchText} /></CardBody></Card>}
            >
            <Card className="@container">
              <Table size="sm" stack="xl">
                <caption className="sr-only">{w.caption(terms.privateInvoiceView[p.view], overdue)}</caption>
                <thead>
                  <tr>
                    {head("invoice")}
                    {head("customer", "hidden @xl:table-cell")}
                    {head("issued", "hidden @3xl:table-cell")}
                    {head("amount", "hidden text-end @xl:table-cell")}
                    {head("late", "hidden @xl:table-cell")}
                    <th scope="col"><span className="sr-only">{t.office.billing.actions}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((i) => {
                    const s = invoiceState(i, lang);
                    const part = i.owedCents > 0 && i.owedCents < i.amountCents;
                    const money = part ? i.owedCents : i.amountCents;
                    return (
                      <RowShown key={i.id} id={i.id}>
                      <tr className="row-link-host">
                        <th scope="row" className="font-normal">
                          <span className="flex flex-col gap-0.5">
                            {/* A phone: the badge beside the name, and the customer and amount on the muted line under it. */}
                            <span className="flex min-w-0 items-center justify-between gap-2">
                              <Link href={`${BASE}/${i.id}`} className="link link-hover font-semibold row-link">{invoiceName(i, lang)}</Link>
                              <span className="flex-none @xl:hidden"><StateLabel {...s} /></span>
                            </span>
                            <span className="text-sm text-secondary @xl:hidden">
                              <Link href={`${BASE}/customers/${i.customer.id}`} className="link link-hover row-link-over">{i.customer.name}</Link>
                              {" · "}
                              <span className="tabular-nums">{dollars(money)}{part && ` ${w.of(dollars(i.amountCents))}`}</span>
                            </span>
                            {i.memo && <span className="text-sm text-secondary">{i.memo}</span>}
                          </span>
                        </th>
                        <td className="hidden @xl:table-cell">
                          <Link href={`${BASE}/customers/${i.customer.id}`} className="link link-hover row-link-over">{i.customer.name}</Link>
                        </td>
                        <td data-label={w.issued} className="hidden whitespace-nowrap @3xl:table-cell">{i.issuedOn ? f.dateShort(i.issuedOn) : w.notIssued}</td>
                        <td className="hidden text-end tabular-nums @xl:table-cell">
                          <span className="flex flex-col gap-0.5">
                            <span className={i.owedCents > 0 ? "font-semibold" : undefined}>{dollars(money)}</span>
                            {part && <span className="text-sm text-secondary">{w.of(dollars(i.amountCents))}</span>}
                          </span>
                        </td>
                        <td className="hidden @xl:table-cell"><StateLabel {...s} /></td>
                        {/* D-64: the row opens the invoice; a draft to finish or a payment to record keeps its action, on top of the row. */}
                        <td className="text-end">
                          {can.billing && i.status === "draft" && (
                            <Link href={`${BASE}/${i.id}`} className="btn btn-sm row-link-over whitespace-nowrap">{w.finishDraft}</Link>
                          )}
                          {can.billing && i.owedCents > 0 && <PaymentDialog invoice={i} today={p.today} onList />}
                        </td>
                      </tr>
                      </RowShown>
                    );
                  })}
                </tbody>
              </Table>
            </Card>
            </ListRows>
          ) : (
            <Card>
              <CardBody>
                <p className="text-secondary">{lateOnly ? w.nothingPastDue : terms.privateInvoiceViewEmpty[p.view]}</p>
              </CardBody>
            </Card>
          )}
          </IndexList>
          </section>
        </ListSearch>
      ) : (
        <Card>
          <CardBody>
            {p.customers.length ? (
              <EmptyState
                icon={<Receipt aria-hidden />}
                title={w.emptyTitle}
                description={w.emptyText}
                actions={can.billing && <NewInvoiceDialog customers={p.customers} />}
              />
            ) : (
              <EmptyState
                icon={<Building2 aria-hidden />}
                title={w.firstTitle}
                description={w.firstText}
                actions={<Link href={`${BASE}/customers`} className="btn btn-primary">{w.goCustomers}</Link>}
              />
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
