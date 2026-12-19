import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { MyPlaces } from "@tendline/contracts";
import { Landmark } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { PlaceList } from "@/components/place-list";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.centersTitle };
}

/** VISIT-18 (D-91): the Regional Centers the office assigned this person to, and the ones their individuals belong to while they are assigned to them. */
export default async function RegionalCentersPage() {
  const [{ centers }, { t }] = await Promise.all([read<MyPlaces>("/me/places"), getWords()]);
  const w = t.places;
  return (
    <>
      <AppBar title={w.centersTitle} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.centersLede}</p>
        {centers.length ? (
          <PlaceList
            title={w.centersTitle}
            search={w.searchCenters}
            detail={w.counties}
            rows={centers.map((x) => ({ id: x.id, href: `/regional-centers/${x.id}`, name: x.name, detail: x.counties.join(", "), mine: x.mine, assigned: x.assigned }))}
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
