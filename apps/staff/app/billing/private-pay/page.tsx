import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { StatStrip } from "@tendline/ui/stat-strip";
import { PRIVATE_INVOICE_VIEWS } from "@tendline/contracts";
import { Building2, Receipt, Users } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { HomeNumber, HomePanel, HomePanels, HomeTodo, PANEL_ROWS, todoAll, todoFrom } from "@/components/home-parts";
import { StateLabel } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { monthShort } from "@/lib/billing";
import { dollars } from "@/lib/format";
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
 * D-132: the home page standard. The invoices keep their tabs and table here:
 * no other page lists them.
 */
export default async function PrivatePayPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can] = await Promise.all([searchParams, rights()]);
  const { lang, t, terms, f } = await getWords();
  const w = t.office.privatePay;
  const p = await getPrivatePay(raw.view);
  // To do and the numbers count the open invoices, whichever tab shows.
  const open = p.view === "open" ? p.invoices : (await getPrivatePay()).invoices;
  const owed = open.filter((i) => i.owedCents > 0);
  const late = owed.filter((i) => i.overdue);
  const overdue = p.view === "open" ? late.length : 0;
  const todo = payTodo(p, open, { bill: can.billing }, lang);
  const unbilled = unbilledTotal(p);
  const total = p.counts.open + p.counts.paid + p.counts.void;
  const href = (v: string) => (v === "open" ? BASE : `${BASE}?view=${v}`);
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
        // D-132: each number opens the list it counts.
        <StatStrip label={w.money}>
          <HomeNumber href={p.unbilled.length ? "#not-billed" : BASE} title={w.notBilled} value={dollars(unbilled.cents)} desc={w.sessions(unbilled.sessions)} />
          <HomeNumber href={BASE} title={w.waiting} value={dollars(p.openCents)} desc={t.office.billing.home.invoices(owed.length)} />
          <HomeNumber
            href={BASE}
            title={w.overdue}
            value={<span className={p.overdueCents ? "text-error" : undefined}>{dollars(p.overdueCents)}</span>}
            desc={late.length ? t.office.billing.home.invoices(late.length) : w.nothingPastDue}
          />
          <HomeNumber href={href("paid")} title={w.paidIn(monthShort(p.today.slice(0, 7), lang))} value={dollars(p.paidThisMonth.cents)} desc={w.payments(p.paidThisMonth.payments)} />
        </StatStrip>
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
        <>
          <div className="flex flex-col gap-1">
            <Heading level={2} size={5}>{w.invoices}</Heading>
            <p className="text-sm text-secondary">{w.invoicesText}</p>
          </div>
          <StatusTabs
            label={w.invoices}
            tabs={PRIVATE_INVOICE_VIEWS.map((v) => ({ label: terms.privateInvoiceView[v], href: href(v), count: p.counts[v], current: v === p.view }))}
          />
          {p.invoices.length ? (
            <Card className="@container">
              <Table size="sm" stack="xl">
                <caption className="sr-only">{w.caption(terms.privateInvoiceView[p.view], overdue)}</caption>
                <thead>
                  <tr>
                    <th scope="col">{w.invoice}</th>
                    <th scope="col" className="hidden @xl:table-cell">{w.customer}</th>
                    <th scope="col" className="hidden @3xl:table-cell">{w.issued}</th>
                    <th scope="col" className="hidden text-end @xl:table-cell">{p.view === "open" ? w.owed : t.office.billing.amount}</th>
                    <th scope="col" className="hidden @xl:table-cell">{t.office.billing.status}</th>
                    <th scope="col"><span className="sr-only">{t.office.billing.actions}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {p.invoices.map((i) => {
                    const s = invoiceState(i, lang);
                    const part = i.owedCents > 0 && i.owedCents < i.amountCents;
                    const money = part ? i.owedCents : i.amountCents;
                    return (
                      <tr key={i.id} className="row-link-host">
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
                    );
                  })}
                </tbody>
              </Table>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <p className="text-secondary">{terms.privateInvoiceViewEmpty[p.view]}</p>
              </CardBody>
            </Card>
          )}
        </>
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
