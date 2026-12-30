import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { NewServiceForm } from "@/app/regional-centers/service-dialogs";
import { getPartner } from "../../../../data";
import { partnerTab } from "../../../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.form.addService };
}

/** D-179: one more service a community partner pays for, in a modal (D-152). The same form as a Regional Center's; the vendor number may stay empty. */
export default async function NewPartnerServicePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const one = await getPartner(id);
  if (!one || !one.facility.active) notFound();
  const back = partnerTab(id, "services");
  return (
    <PageModal back={back} title={t.office.centers.form.addService} sub={t.office.partners.addServiceText(one.facility.name)}>
      <NewServiceForm partnerId={id} back={back} />
    </PageModal>
  );
}
