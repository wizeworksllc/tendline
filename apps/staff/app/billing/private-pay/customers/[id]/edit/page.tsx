import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { BASE } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { customerPage } from "../../../customers";
import { getCustomer } from "../../../data";
import { CustomerForm } from "../../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.customer.editTitle };
}

/** BILL-07 (D-131): who to bill and where, a form page of its own. Only those who bill. */
export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.billing) notFound();
  const cu = await getCustomer(id);
  if (!cu) notFound();
  const w = t.office.records.customer;
  const back = customerPage(cu.id);
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs
        items={[
          { label: t.office.billing.title, href: "/billing" },
          { label: t.office.privatePay.title, href: BASE },
          { label: t.office.customers.title, href: `${BASE}/customers` },
          { label: cu.name, href: back },
          { label: w.editTitle },
        ]}
      />
      <PageHeader title={w.editTitle} description={w.editLede(cu.name)} />
      <CustomerForm customer={cu} back={back} />
    </div>
  );
}
