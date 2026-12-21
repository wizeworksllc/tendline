import type { Metadata } from "next";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PARTNER_KINDS, type PartnerKind } from "@tendline/contracts";
import { Building2 } from "@tendline/ui/icons";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { PageHeader } from "@tendline/ui/page-header";
import { getCustomers } from "@/app/billing/private-pay/data";
import { ActList } from "@/components/act-list";
import { FilterPills } from "@/components/filter-pills";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartners } from "./data";
import { AddFacilityDialog } from "./dialogs";
import { PartnerSearch, PartnerSearchBox, PartnersTable } from "./partners-table";
import { inKind, listTodo, partnersOf } from "./partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.list };
}

/**
 * VISIT-17 (D-111): group homes, day programs, supported living and everyone
 * billed directly, in one list: what to fix first, then who goes where, when
 * and who pays.
 */
export default async function CommunityPartnersPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const [{ kind: asked }, { items }, { customers }, { lang, t, terms }, can] = await Promise.all([searchParams, getPartners(), getCustomers(), getWords(), rights()]);
  const w = t.settings.facilities;
  const kind = PARTNER_KINDS.find((k) => k === asked) ?? null;
  const partners = partnersOf(items, customers);
  const shown = kind ? partners.filter((p) => inKind(p, kind)) : partners;
  const label = (k: PartnerKind) => (k === "private_pay" ? w.privatePay : terms.facilityType[k]);
  const count = (k: PartnerKind) => partners.filter((p) => inKind(p, k)).length;
  const add = can.settings && <AddFacilityDialog customers={customers.filter((c) => c.active)} />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={w.list} description={t.office.partners.lede} actions={partners.length > 0 && add} />
      <ActList title={t.office.billing.home.todo.title} lines={listTodo(items, can, lang)} />
      {partners.length ? (
        <PartnerSearch>
          <ListToolbar
            start={
              <FilterPills
                label={w.kinds}
                pills={[
                  { label: w.all, href: "/community-partners", count: partners.length, current: kind === null },
                  // A kind with nobody in it is no filter, unless it is the one asked for.
                  ...PARTNER_KINDS.filter((k) => k === kind || count(k) > 0).map((k) => ({
                    label: label(k),
                    href: `/community-partners?kind=${k}`,
                    count: count(k),
                    current: kind === k,
                  })),
                ]}
              />
            }
          >
            <PartnerSearchBox />
          </ListToolbar>
          {shown.length ? (
            <PartnersTable partners={shown} />
          ) : (
            <Card>
              <CardBody>
                <EmptyState icon={<Building2 aria-hidden />} title={w.noneOfKind} description={w.noneOfKindText} />
              </CardBody>
            </Card>
          )}
        </PartnerSearch>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Building2 aria-hidden />} title={w.none} description={w.noneText} actions={add} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
