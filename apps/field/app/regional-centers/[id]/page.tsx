import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { MyCenter } from "@tendline/contracts";
import { PersonAvatar } from "@/components/person-avatar";
import { ContactLines, MineHere, OthersHere, WhyHere } from "@/components/place-parts";
import { RecordColumns, RecordHeader, RecordPage } from "@/components/record-parts";
import { AddLogLink } from "@/components/service-logs/add-log-link";
import { getWords } from "@/lib/lang";
import { readOne } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.centersTitle };
}

/** VISIT-18 (D-91), D-131: one Regional Center: who to call, its Service Coordinators for this person's individuals, and who is served there. On a phone who to call comes first. */
export default async function RegionalCenterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [center, words] = await Promise.all([readOne<MyCenter>(`/me/places/centers/${encodeURIComponent(id)}`), getWords()]);
  const w = words.t.places;
  return (
    <RecordPage titleId="center-name" crumbs={[{ label: w.centersTitle, href: "/regional-centers" }, { label: center.name }]}>
      <RecordHeader titleId="center-name" title={center.name} photo={<PersonAvatar name={center.name} size="lg" shape="rounded" label={false} />} actions={<AddLogLink start={{ center: center.id }} label={words.t.serviceLogs.add} />} />
      <WhyHere place={center} words={words} />
      <RecordColumns
        sideFirst
        side={
          <>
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
          </>
        }
        main={
          <>
            <MineHere clients={center.clients} today={center.today} words={words} />
            <OthersHere clients={center.clients} words={words} />
          </>
        }
      />
    </RecordPage>
  );
}
