import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { Building2 } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { BASE, rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getCustomers } from "../data";
import { CustomerDialog } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.customers.listTitle };
}

/** BILL-07: the facilities and agencies billed directly, their rates today and what they owe. */
export default async function CustomersPage() {
  const [{ customers }, can] = await Promise.all([getCustomers(), rights()]);
  const { lang, t, terms } = await getWords();
  const w = t.office.customers;
  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><Link href={BASE}>{t.office.privatePay.title}</Link></li>
        <li><span aria-current="page">{w.title}</span></li>
      </Breadcrumb>
      <PageHeader
        title={w.title}
        description={w.text}
        actions={can.billing && customers.length > 0 && <CustomerDialog />}
      />
      {customers.length ? (
        <Card className="@container">
          <Table stack="xl">
            <caption className="sr-only">{w.listTitle}</caption>
            <thead>
              <tr>
                <th scope="col">{w.customer}</th>
                <th scope="col">{w.ratesToday}</th>
                <th scope="col" className="hidden @3xl:table-cell">{w.daysToPay}</th>
                <th scope="col" className="text-end">{w.owed}</th>
                <th scope="col" className="text-end">{w.overdue}</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((cu) => (
                <tr key={cu.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-2">
                        <Link href={`${BASE}/customers/${cu.id}`} className="link link-hover font-semibold">{cu.name}</Link>
                        {!cu.active && <Badge size="sm" variant="ghost">{w.inactive}</Badge>}
                      </span>
                      <span className="text-sm text-secondary">{[cu.contactName, cu.city].filter(Boolean).join(" · ") || w.noContact}</span>
                    </span>
                  </th>
                  <td data-label={w.ratesToday}>
                    {cu.rates.length ? (
                      <span className="flex flex-col gap-0.5">
                        {cu.rates.map((r) => (
                          <span key={r.id} className="whitespace-nowrap">
                            {terms.service[r.service]} <span className="tabular-nums">{rateText(r.rateCents, r.unit, lang)}</span>
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-warning">{w.noRates}</span>
                    )}
                  </td>
                  <td data-label={w.daysToPay} className="hidden tabular-nums @3xl:table-cell">{cu.termsDays === 0 ? w.onReceipt : cu.termsDays}</td>
                  <td data-label={w.owed} className="text-end tabular-nums">{dollars(cu.openCents)}</td>
                  <td data-label={w.overdue} className={`text-end tabular-nums ${cu.overdueCents ? "font-semibold text-error" : ""}`}>{dollars(cu.overdueCents)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Building2 aria-hidden />}
              title={w.emptyTitle}
              description={can.billing ? w.emptyText : `${w.emptyText} ${w.whoAdds}`}
              actions={can.billing ? <CustomerDialog /> : <Link href="/settings/users" className="btn">{w.giveRole}</Link>}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
