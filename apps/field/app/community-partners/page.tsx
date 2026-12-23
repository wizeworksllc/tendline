import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PLACE_WHYS, type MyPlaces, type PartnerKind } from "@tendline/contracts";
import { Building2 } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { IndexViews } from "@/components/index-parts";
import { PlaceList } from "@/components/place-list";
import { listHref } from "@/lib/index-list";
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
 * D-131: Kind is the first filter (`?kind=`, as the tabs were), when they have more than one kind; then Why
 * (assigned, or their individuals are there), the search and the Table/Cards switch.
 */
export default async function CommunityPartnersPage({ searchParams }: { searchParams: Promise<{ kind?: string; why?: string; view?: string; page?: string }> }) {
  const raw = await searchParams;
  const [{ partners }, { t, terms }] = await Promise.all([read<MyPlaces>("/me/places"), getWords()]);
  const w = t.places;
  const kinds = kindsOf(partners);
  const kind = kinds.find((k) => k === raw.kind) ?? null;
  const why = whyOf(raw.why);
  const ofKind = kind ? partners.filter((p) => inKind(p, kind)) : partners;
  const shown = why ? ofKind.filter((p) => isWhy(p, why)) : ofKind;
  const label = (k: PartnerKind) => (k === "private_pay" ? w.privatePay : terms.facilityType[k]);
  const cards = raw.view === "cards";
  const now = { kind: kind ?? undefined, why: why ?? undefined, view: cards ? "cards" : undefined, page: raw.page };
  // A kind's Why counts are the kind's own, so the choices match the list under them.
  const counts = whyCounts(ofKind);
  return (
    <>
      <AppBar title={w.partnersTitle} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.partnersLede}</p>
        {partners.length ? (
          <PlaceList
            path="/community-partners"
            title={w.partnersTitle}
            filtersTitle={w.filterPartners}
            search={w.searchPartners}
            detail={w.kind}
            cards={cards}
            clearHref={kind || why ? listHref("/community-partners", now, { kind: undefined, why: undefined, page: undefined }) : null}
            view={<IndexViews cards={cards} tableHref={listHref("/community-partners", now, { view: undefined })} cardsHref={listHref("/community-partners", now, { view: "cards" })} words={t.index} />}
            filters={[
              ...(kinds.length > 1
                ? [{ key: "kind", label: w.kinds, place: "row" as const, options: [{ value: "", label: w.allKinds, count: partners.length }, ...kinds.map((k) => ({ value: k, label: label(k), count: partners.filter((p) => inKind(p, k)).length }))] }]
                : []),
              { key: "why", label: w.why, place: kinds.length > 1 ? "wide" : "row", options: [{ value: "", label: w.anyWhy, count: ofKind.length }, ...PLACE_WHYS.map((x) => ({ value: x, label: w.whys[x], count: counts[x] }))] },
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
