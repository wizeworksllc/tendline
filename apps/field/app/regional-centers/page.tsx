import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PLACE_WHYS, type MyPlaces } from "@tendline/contracts";
import { Landmark } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { PlaceList } from "@/components/place-list";
import { getWords } from "@/lib/lang";
import { isWhy, whyCounts, whyOf } from "@/lib/place-filter";
import { read } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.centersTitle };
}

/**
 * VISIT-18 (D-91): the Regional Centers the office assigned this person to, and the ones their individuals belong to while they are assigned to them.
 * D-131, D-159: Why is the filter (assigned, or their individuals belong there).
 */
export default async function RegionalCentersPage({ searchParams }: { searchParams: Promise<{ why?: string }> }) {
  const raw = await searchParams;
  const [{ centers }, { t }] = await Promise.all([read<MyPlaces>("/me/places"), getWords()]);
  const w = t.places;
  const why = whyOf(raw.why);
  const counts = whyCounts(centers);
  return (
    <>
      <AppBar title={w.centersTitle} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede>{w.centersLede}</PageLede>
        {centers.length ? (
          <PlaceList
            path="/regional-centers"
            title={w.centersTitle}
            find="findCenter"
            detail={w.counties}
            filters={[{ key: "why", label: w.why, icon: "show", options: [{ value: "", label: w.anyWhy, count: centers.length }, ...PLACE_WHYS.map((x) => ({ value: x, label: w.whys[x], count: counts[x] }))] }]}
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
