import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { Building2 } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { BASE, rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { words } from "@/lib/words";
import { getCustomers } from "../data";
import { CustomerDialog } from "../dialogs";

export const metadata: Metadata = { title: "Private-pay customers" };

/** BILL-07: the facilities and agencies billed directly, their rates today and what they owe. */
export default async function CustomersPage() {
  const [{ customers }, can] = await Promise.all([getCustomers(), rights()]);
  const { lang } = await getWords();
  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">Billing</Link></li>
        <li><Link href={BASE}>Private pay</Link></li>
        <li><span aria-current="page">Customers</span></li>
      </Breadcrumb>
      <PageHeader
        title="Customers"
        description="Facilities and agencies that pay for consulting or training themselves. Each has its own rates and days to pay."
        actions={can.billing && customers.length > 0 && <CustomerDialog />}
      />
      {customers.length ? (
        <Card className="@container">
          <Table stack="xl">
            <caption className="sr-only">Private-pay customers</caption>
            <thead>
              <tr>
                <th scope="col">Customer</th>
                <th scope="col">Rates today</th>
                <th scope="col" className="hidden @3xl:table-cell">Days to pay</th>
                <th scope="col" className="text-end">Owed</th>
                <th scope="col" className="text-end">Overdue</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((cu) => (
                <tr key={cu.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-2">
                        <Link href={`${BASE}/customers/${cu.id}`} className="link link-hover font-semibold">{cu.name}</Link>
                        {!cu.active && <Badge size="sm" variant="ghost">Inactive</Badge>}
                      </span>
                      <span className="text-sm text-secondary">{[cu.contactName, cu.city].filter(Boolean).join(" · ") || "No contact yet"}</span>
                    </span>
                  </th>
                  <td data-label="Rates today">
                    {cu.rates.length ? (
                      <span className="flex flex-col gap-0.5">
                        {cu.rates.map((r) => (
                          <span key={r.id} className="whitespace-nowrap">
                            {words.service[r.service]} <span className="tabular-nums">{rateText(r.rateCents, r.unit, lang)}</span>
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-warning">No rates yet</span>
                    )}
                  </td>
                  <td data-label="Days to pay" className="hidden tabular-nums @3xl:table-cell">{cu.termsDays === 0 ? "On receipt" : cu.termsDays}</td>
                  <td data-label="Owed" className="text-end tabular-nums">{dollars(cu.openCents)}</td>
                  <td data-label="Overdue" className={`text-end tabular-nums ${cu.overdueCents ? "font-semibold text-error" : ""}`}>{dollars(cu.overdueCents)}</td>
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
              title="No customers yet"
              description="Add a facility or agency that pays for consulting or training itself. Then add its rates and start an invoice."
              actions={can.billing && <CustomerDialog />}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
