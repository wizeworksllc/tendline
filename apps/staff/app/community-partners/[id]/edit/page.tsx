import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { getCustomers } from "@/app/billing/private-pay/data";
import { getVerification } from "@/app/settings/visit-verification/data";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartner } from "../../data";
import { FacilityForm } from "../../dialogs";
import { partnerPage } from "../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.partner.editTitle };
}

/** VISIT-10 (D-131): a partner's place details, a form page of its own. Only those who change settings. */
export default async function EditPartnerPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const [one, { customers }, { rules }] = await Promise.all([getPartner(id), getCustomers(), getVerification()]);
  if (!one) notFound();
  const f = one.facility;
  const w = t.office.records.partner;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.settings.facilities.list, href: "/community-partners" }, { label: f.name, href: partnerPage(f.id) }, { label: w.editTitle }]} />
      <PageHeader title={w.editTitle} description={w.editLede(f.name)} />
      <FacilityForm facility={f} customers={customers.filter((c) => c.active)} radius={rules.checkInRadiusMeters} />
    </div>
  );
}
