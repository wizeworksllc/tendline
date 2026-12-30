import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { ServiceForm } from "@/app/regional-centers/service-dialogs";
import { getPartner, getPartnerServices } from "../../../../../data";
import { partnerTab } from "../../../../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.form.editService };
}

/** D-179: one partner service's name, codes and rates, and the way to end it, in a modal (D-152). */
export default async function EditPartnerServicePage({ params }: { params: Promise<{ id: string; serviceId: string }> }) {
  const [{ id, serviceId }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const [one, list] = await Promise.all([getPartner(id), getPartnerServices(id)]);
  const s = list?.services.find((x) => x.id === serviceId);
  if (!one || !s) notFound();
  const back = partnerTab(id, "services");
  return (
    <PageModal back={back} title={t.office.centers.form.editService} sub={t.office.partners.serviceLede(s.name, one.facility.name)}>
      <ServiceForm service={s} gap={undefined} back={back} />
    </PageModal>
  );
}
