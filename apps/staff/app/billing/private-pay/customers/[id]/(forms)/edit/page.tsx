import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { customerPage } from "../../../../customers";
import { getCustomer } from "../../../../data";
import { CustomerForm } from "../../../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.customer.editTitle };
}

/** BILL-07 (D-131): who to bill and where, in a modal (D-152). Only those who bill. */
export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.billing) notFound();
  const cu = await getCustomer(id);
  if (!cu) notFound();
  const w = t.office.records.customer;
  const back = customerPage(cu.id);
  return (
    <PageModal back={back} title={w.editTitle} sub={w.editLede(cu.name)}>
      <CustomerForm customer={cu} back={back} />
    </PageModal>
  );
}
