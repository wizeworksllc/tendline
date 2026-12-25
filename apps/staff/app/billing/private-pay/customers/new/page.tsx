import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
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
    <PageModal back={back} title={w.addCustomer} sub={w.addText}>
      <AddCustomerForm places={places} back={back} />
    </PageModal>
  );
}
