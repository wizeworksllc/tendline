import type { Metadata } from "next";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PARTNER_KINDS, type PartnerKind } from "@tendline/contracts";
import { Building2 } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { getCustomers } from "@/app/billing/private-pay/data";
import { AddCustomerDialog } from "@/app/billing/private-pay/dialogs";
import { getVerification } from "@/app/settings/visit-verification/data";
import { FilterPills } from "@/components/filter-pills";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getFacilities } from "./data";
import { AddFacilityDialog } from "./dialogs";
import { PartnersTable } from "./partners-table";
import { inKind, partnersOf } from "./partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.list };
}

/** VISIT-17: group homes, day programs, supported living and everyone billed directly, in one list (D-89). */
export default async function CommunityPartnersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ kind: asked }, { items }, { customers, places }, { rules }, { t, terms }, can] = await Promise.all([
    searchParams,
    getFacilities(),
    getCustomers(),
    getVerification(),
    getWords(),
    rights(),
  ]);
  const w = t.settings.facilities;
  const kind = PARTNER_KINDS.find((k) => k === asked) ?? null;
  const partners = partnersOf(items, customers);
  const shown = kind ? partners.filter((p) => inKind(p, kind)) : partners;
  const radius = rules.checkInRadiusMeters;
  const unmapped = items.filter((f) => f.active && !f.mapped).length;
  const label = (k: PartnerKind) => (k === "private_pay" ? w.privatePay : terms.facilityType[k]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={w.list}
        description={w.lede}
        actions={
          (can.settings || can.billing) && (
            <>
              {can.billing && <AddCustomerDialog places={places} label={w.addCustomer} />}
              {can.settings && <AddFacilityDialog customers={customers.filter((c) => c.active)} radius={radius} />}
            </>
          )
        }
      />
      {unmapped > 0 && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{w.unmapped(unmapped)}</AlertTitle>
            <AlertDescription>{w.unmappedText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {partners.length > 0 && (
        <FilterPills
          label={w.kinds}
          pills={[
            { label: w.all, href: "/community-partners", count: partners.length, current: kind === null },
            ...PARTNER_KINDS.map((k) => ({
              label: label(k),
              href: `/community-partners?kind=${k}`,
              count: partners.filter((p) => inKind(p, k)).length,
              current: kind === k,
            })),
          ]}
        />
      )}
      {shown.length ? (
        <PartnersTable partners={shown} radius={radius} />
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Building2 aria-hidden />}
              title={partners.length ? w.noneOfKind : w.none}
              description={partners.length ? w.noneOfKindText : w.noneText}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
