import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCustomers } from "@/app/billing/private-pay/data";
import { getVerification } from "@/app/settings/visit-verification/data";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartner } from "../../../data";
import { FacilityForm } from "../../../dialogs";
import { partnerPage } from "../../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.partner.editTitle };
}

/** VISIT-10 (D-131): a partner's place details, in a modal (D-152). Only those who change settings. */
export default async function EditPartnerPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const [one, { customers }, { rules }] = await Promise.all([getPartner(id), getCustomers(), getVerification()]);
  if (!one) notFound();
  const f = one.facility;
  const w = t.office.records.partner;
  return (
    <PageModal back={partnerPage(f.id)} title={w.editTitle} sub={w.editLede(f.name)}>
      <FacilityForm facility={f} customers={customers.filter((c) => c.active)} radius={rules.checkInRadiusMeters} />
    </PageModal>
  );
}
