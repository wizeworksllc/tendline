import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { BASE } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getCustomers } from "../../data";
import { AddCustomerForm } from "../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.ppDialog.addCustomer };
}

/** BILL-07 (D-110, D-131, form pages): a new customer and its first rates. Only those who bill. A good save opens the customer. */
export default async function AddCustomerPage() {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.billing) notFound();
  const { places } = await getCustomers();
  const w = t.office.ppDialog;
  const back = `${BASE}/customers`;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs
        items={[
          { label: t.office.billing.title, href: "/billing" },
          { label: t.office.privatePay.title, href: BASE },
          { label: t.office.customers.title, href: back },
          { label: w.addCustomer },
        ]}
      />
      <PageHeader title={w.addCustomer} description={w.addText} />
      <AddCustomerForm places={places} back={back} />
    </div>
  );
}
