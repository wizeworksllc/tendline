import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PLACE_WHYS, type MyPlaces } from "@tendline/contracts";
import { Landmark } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { IndexViews } from "@/components/index-parts";
import { PlaceList } from "@/components/place-list";
import { listHref } from "@/lib/index-list";
import { getWords } from "@/lib/lang";
import { isWhy, whyCounts, whyOf } from "@/lib/place-filter";
import { read } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.centersTitle };
}

/**
 * VISIT-18 (D-91): the Regional Centers the office assigned this person to, and the ones their individuals belong to while they are assigned to them.
 * D-131: Why is the filter (assigned, or their individuals belong there), then the search and the Table/Cards switch.
 */
export default async function RegionalCentersPage({ searchParams }: { searchParams: Promise<{ why?: string; view?: string; page?: string }> }) {
  const raw = await searchParams;
  const [{ centers }, { t }] = await Promise.all([read<MyPlaces>("/me/places"), getWords()]);
  const w = t.places;
  const why = whyOf(raw.why);
  const counts = whyCounts(centers);
  const cards = raw.view === "cards";
  const now = { why: why ?? undefined, view: cards ? "cards" : undefined, page: raw.page };
  return (
    <>
      <AppBar title={w.centersTitle} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.centersLede}</p>
        {centers.length ? (
          <PlaceList
            path="/regional-centers"
            title={w.centersTitle}
            filtersTitle={w.filterCenters}
            search={w.searchCenters}
            detail={w.counties}
            cards={cards}
            clearHref={why ? listHref("/regional-centers", now, { why: undefined, page: undefined }) : null}
            view={<IndexViews cards={cards} tableHref={listHref("/regional-centers", now, { view: undefined })} cardsHref={listHref("/regional-centers", now, { view: "cards" })} words={t.index} />}
            filters={[{ key: "why", label: w.why, place: "row", options: [{ value: "", label: w.anyWhy, count: centers.length }, ...PLACE_WHYS.map((x) => ({ value: x, label: w.whys[x], count: counts[x] }))] }]}
            rows={(why ? centers.filter((x) => isWhy(x, why)) : centers).map((x) => ({
              id: x.id,
              href: `/regional-centers/${x.id}`,
              name: x.name,
              // Regional Centers have no photo: their initials show.
              photoId: null,
              detail: x.counties.join(", "),
              mine: x.mine,
              assigned: x.assigned,
            }))}
          />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Landmark aria-hidden />} title={w.noCenters} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
