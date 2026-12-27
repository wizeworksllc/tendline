import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PLACE_WHYS, type MyPlaces, type PartnerKind } from "@tendline/contracts";
import { Building2 } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { PlaceList } from "@/components/place-list";
import { getWords } from "@/lib/lang";
import { inKind, isWhy, kindsOf, whyCounts, whyOf } from "@/lib/place-filter";
import { read } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.partnersTitle };
}

/**
 * VISIT-17, VISIT-18 (D-91): the homes, programs and private-pay customers the
 * office assigned this person to, and the ones their individuals are at while
 * they are assigned to them.
 * D-131, D-159: Kind is the first filter (`?kind=`, as the tabs were), when they have more than one kind; then Why
 * (assigned, or their individuals are there).
 */
export default async function CommunityPartnersPage({ searchParams }: { searchParams: Promise<{ kind?: string; why?: string }> }) {
  const raw = await searchParams;
  const [{ partners }, { t, terms }] = await Promise.all([read<MyPlaces>("/me/places"), getWords()]);
  const w = t.places;
  const kinds = kindsOf(partners);
  const kind = kinds.find((k) => k === raw.kind) ?? null;
  const why = whyOf(raw.why);
  const ofKind = kind ? partners.filter((p) => inKind(p, kind)) : partners;
  const shown = why ? ofKind.filter((p) => isWhy(p, why)) : ofKind;
  const label = (k: PartnerKind) => (k === "private_pay" ? w.privatePay : terms.facilityType[k]);
  // A kind's Why counts are the kind's own, so the choices match the list under them.
  const counts = whyCounts(ofKind);
  return (
    <>
      <AppBar title={w.partnersTitle} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede>{w.partnersLede}</PageLede>
        {partners.length ? (
          <PlaceList
            path="/community-partners"
            title={w.partnersTitle}
            find="findPartner"
            detail={w.kind}
            filters={[
              ...(kinds.length > 1
                ? [{ key: "kind", label: w.kinds, icon: "kind" as const, options: [{ value: "", label: w.allKinds, count: partners.length }, ...kinds.map((k) => ({ value: k, label: label(k), count: partners.filter((p) => inKind(p, k)).length }))] }]
                : []),
              { key: "why", label: w.why, icon: "show", options: [{ value: "", label: w.anyWhy, count: ofKind.length }, ...PLACE_WHYS.map((x) => ({ value: x, label: w.whys[x], count: counts[x] }))] },
            ]}
            rows={shown.map((p) => ({
              id: p.id,
              href: `/community-partners/${p.id}`,
              name: p.name,
              photoId: p.photoId,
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
