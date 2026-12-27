import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@wizeworks/silicaui-react";
import { CUSTOMER_TABS, type CustomerTab } from "@tendline/contracts";
import { ActAlerts } from "@/components/act-list";
import { PersonAvatar } from "@/components/person-avatar";
import { recentLogs } from "@/components/record-lists/data";
import { PageCrumbs, RecordHeader } from "@/components/record-parts";
import { RecordTabs } from "@/components/record-tabs";
import { getWords } from "@/lib/lang";
import { BASE } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { billSessions } from "../../../actions";
import { customerPage, customerTab, customerTodo } from "../../../customers";
import { getCustomer } from "../../../data";
import { CustomerMore, NewInvoiceDialog } from "../../../dialogs";

/**
 * BILL-07 (D-110, D-131, D-161): every tab of a private pay customer's record shares this frame: the breadcrumb, the
 * customer and what it owes, what to do in the pill, and the tabs. Service logs are for a reader of the schedule.
 */
export default async function CustomerLayout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const [{ id }, can, { lang, t, f }] = await Promise.all([params, rights(), getWords()]);
  const w = t.office.customers;
  const cu = await getCustomer(id);
  if (!cu) notFound();
  const u = cu.unbilled;
  const bill = can.billing ? billSessions.bind(null, cu.id, u?.draftId ?? null, u?.sessionIds ?? []) : null;
  const logs = can.see.visits ? await recentLogs({ of: "customer", id }) : null;
  // null: the reader may not open it.
  const counts: Record<Exclude<CustomerTab, "overview">, number | null> = { invoices: cu.invoices.length, "service-logs": logs && logs.total };
  return (
    <article aria-labelledby="customer-title" className="flex flex-col gap-page">
      <PageCrumbs
        items={[
          { label: t.office.billing.title, href: "/billing" },
          { label: t.office.privatePay.title, href: BASE },
          { label: w.title, href: `${BASE}/customers` },
          { label: cu.name },
        ]}
      />

      <RecordHeader
        titleId="customer-title"
        title={cu.name}
        photo={<PersonAvatar name={cu.name} photoId={null} shape="rounded" size="lg" label={false} />}
        badge={!cu.active && <Badge color="neutral" variant="soft">{w.inactive}</Badge>}
        facts={
          cu.overdueCents ? (
            <>
              {w.owes(f.money(cu.openCents))}
              <span className="font-semibold text-error">{w.overdueAmount(f.money(cu.overdueCents))}</span>
            </>
          ) : cu.dueOn ? (
            w.owesBy(f.money(cu.openCents), f.date(cu.dueOn))
          ) : (
            w.owesNothing
          )
        }
        actions={
          can.billing && (
            <>
              <Link href={`${customerPage(cu.id)}/edit`} className="btn">{t.common.edit}</Link>
              {cu.active && cu.rates.length > 0 && <NewInvoiceDialog customers={[cu]} customerId={cu.id} />}
              <CustomerMore customer={cu} />
            </>
          )
        }
      />

      <ActAlerts name={`customer-${cu.id}`} lines={customerTodo(cu, bill, lang)} />
      <RecordTabs
        label={t.clients.record.tabs}
        tabs={CUSTOMER_TABS.flatMap((tab) => {
          const count = tab === "overview" ? undefined : counts[tab];
          return count === null ? [] : [{ key: tab, label: t.office.records.tab[tab], href: customerTab(cu.id, tab), ...(count === undefined ? {} : { count }) }];
        })}
      />
      {children}
    </article>
  );
}
