import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { getCustomers } from "@/app/billing/private-pay/data";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { BASE } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { AddFacilityForm } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.add };
}

/**
 * VISIT-10, D-111 (D-131, form pages): a new home or program and who pays for it. Only those who change
 * settings. A good save opens the partner, or its customer when the partner pays.
 */
export default async function AddPartnerPage() {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.settings) notFound();
  const { customers } = await getCustomers();
  const w = t.settings.facilities;
  const say = t.office.partners.add;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.list, href: "/community-partners" }, { label: w.add }]} />
      <PageHeader
        title={w.add}
        description={
          <>
            {say.text} {say.agency} <Link href={`${BASE}/customers`} className="link link-primary">{say.customers}</Link>.
          </>
        }
      />
      <AddFacilityForm customers={customers.filter((c) => c.active)} />
    </div>
  );
}
