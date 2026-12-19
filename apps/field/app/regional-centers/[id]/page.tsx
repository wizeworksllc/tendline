import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { MyCenter } from "@tendline/contracts";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { ContactLines, MineHere, OthersHere, WhyHere } from "@/components/place-parts";
import { getWords } from "@/lib/lang";
import { readOne } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.centersTitle };
}

/** VISIT-18 (D-91): one Regional Center: who to call, its Service Coordinators for this person's individuals, and who is served there. */
export default async function RegionalCenterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [center, words] = await Promise.all([readOne<MyCenter>(`/me/places/centers/${encodeURIComponent(id)}`), getWords()]);
  const w = words.t.places;
  return (
    <>
      <AppBar start={<BackLink href="/regional-centers" label={w.backToCenters} />} title={center.name} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <WhyHere place={center} words={words} />
        <div className="flex flex-col gap-4 md:gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:items-start md:gap-5 lg:order-2 lg:grid-cols-1">
            <Card>
              <CardBody className="gap-2">
                <Heading level={2} size={6}>{w.contact}</Heading>
                {center.contact.name && <span className="font-semibold">{center.contact.name}</span>}
                <ContactLines phone={center.contact.phone} name={center.contact.name ?? center.name} words={words} />
                {center.counties.length > 0 && <span className="text-sm text-secondary">{`${w.counties}: ${center.counties.join(", ")}`}</span>}
              </CardBody>
            </Card>
            <Card>
              <CardBody className="gap-2">
                <Heading level={2} size={6} id="coordinators">{w.coordinators}</Heading>
                {center.coordinators.length ? (
                  <ul aria-labelledby="coordinators" className="flex flex-col gap-3">
                    {center.coordinators.map((p) => (
                      <li key={p.name} className="flex flex-col">
                        <span className="font-semibold">{p.name}</span>
                        <ContactLines phone={p.phone} email={p.email} name={p.name} words={words} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-secondary">{w.noCoordinators}</p>
                )}
              </CardBody>
            </Card>
          </div>
          <div className="flex min-w-0 flex-col gap-4 md:gap-5 lg:order-1">
            <MineHere clients={center.clients} today={center.today} words={words} />
            <OthersHere clients={center.clients} words={words} />
          </div>
        </div>
      </main>
    </>
  );
}
