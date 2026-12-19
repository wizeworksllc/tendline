import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PARTNER_KINDS, type MyPartnerRow, type MyPlaces, type PartnerKind } from "@tendline/contracts";
import { Building2 } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { LinkTabs } from "@/components/link-tabs";
import { PlaceList } from "@/components/place-list";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.partnersTitle };
}

const inKind = (p: MyPartnerRow, kind: PartnerKind) => (kind === "private_pay" ? p.privatePay : p.type === kind);

/**
 * VISIT-17, VISIT-18 (D-91): the homes, programs and private-pay customers the
 * office assigned this person to, and the ones their individuals are at while
 * they are assigned to them. The tabs are the kinds they have, when there is more than one.
 */
export default async function CommunityPartnersPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const asked = (await searchParams).kind;
  const [{ partners }, { t, terms }] = await Promise.all([read<MyPlaces>("/me/places"), getWords()]);
  const w = t.places;
  const kinds = PARTNER_KINDS.filter((k) => partners.some((p) => inKind(p, k)));
  const kind = kinds.find((k) => k === asked) ?? null;
  const shown = kind ? partners.filter((p) => inKind(p, kind)) : partners;
  const label = (k: PartnerKind) => (k === "private_pay" ? w.privatePay : terms.facilityType[k]);
  const tabs = [
    { label: w.all, href: "/community-partners", count: partners.length, current: kind === null },
    ...kinds.map((k) => ({ label: label(k), href: `/community-partners?kind=${k}`, count: partners.filter((p) => inKind(p, k)).length, current: kind === k })),
  ];
  return (
    <>
      <AppBar title={w.partnersTitle} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.partnersLede}</p>
        {partners.length ? (
          <PlaceList
            key={kind ?? "all"}
            title={w.partnersTitle}
            search={w.searchPartners}
            detail={w.kind}
            start={kinds.length > 1 && <LinkTabs label={w.kinds} tabs={tabs} />}
            rows={shown.map((p) => ({
              id: p.id,
              href: `/community-partners/${p.id}`,
              name: p.name,
              detail: [p.type ? terms.facilityType[p.type] : w.privatePay, p.city].filter(Boolean).join(" · "),
              mine: p.mine,
              assigned: p.assigned,
            }))}
          />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Building2 aria-hidden />} title={w.noPartners} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
