import Link from "next/link";
import { facilityMapHref, tilesFromEnv } from "@tendline/adapter-map";
import { Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { MyPartner } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { PersonAvatar } from "@/components/person-avatar";
import { PlaceMap } from "@/components/place-map";
import { ContactLines, MineHere, OthersHere, WhyHere } from "@/components/place-parts";
import { RecordColumns, RecordHeader, RecordPage } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { NotesCard } from "@/components/team-notes";
import { AddLogLink } from "@/components/service-logs/add-log-link";
import { getWords } from "@/lib/lang";
import { readOne } from "@/lib/read";
import { teamNotes } from "@/lib/team-notes";
import type { Booked } from "../../schedule/data";
import { entryOf } from "../../schedule/entry";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.partnersTitle };
}

const whenOf = (b: Booked) => (b.kind === "visit" ? b.visit.scheduledStart : b.session.scheduledStart);
const order = (b: Booked) => `${whenOf(b).day}T${whenOf(b).time}`;

/**
 * VISIT-18 (D-91), D-131: one community partner: where it is and who to call,
 * who is there, and what this person has booked there. A customer with no
 * place of its own shows only how to reach them. No amounts: those are the
 * office's. On a phone the address and the contact come first.
 */
export default async function CommunityPartnerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [place, words] = await Promise.all([readOne<MyPartner>(`/me/places/partners/${encodeURIComponent(id)}`), getWords()]);
  const { t, terms, f } = words;
  const w = t.places;
  // VISIT-20: only someone the office assigned here reads everyone's notes. Others read them on each individual's page.
  const notes = place.type && place.assigned ? await teamNotes(`/me/places/partners/${place.id}/notes`) : null;
  const line = [place.city, place.state, place.zip].filter(Boolean).join(" ");
  const address = [place.addressLine, line].filter(Boolean).join(", ");
  const booked = [...place.visits.map((visit): Booked => ({ kind: "visit", visit })), ...place.sessions.map((session): Booked => ({ kind: "session", session }))].sort((a, b) => order(a).localeCompare(order(b)));

  const facts = [place.type && terms.facilityType[place.type], place.privatePay && w.privatePay, place.city].filter(Boolean).join(" · ");
  const sideCards = (
    <>
      <Card>
        <CardBody className="gap-3">
          <Heading level={2} size={6}>{w.address}</Heading>
          {place.addressLine ? (
            <span>
              {place.addressLine}
              <br />
              {line}
            </span>
          ) : (
            <span className="text-sm text-secondary">{line || w.noAddress}</span>
          )}
          {/* A facility is a business, so its address may go to a map app. A customer billed directly can be a family's home: never. */}
          {place.type && place.addressLine && (
            <a href={facilityMapHref(address)} target="_blank" rel="noopener noreferrer" className="btn btn-sm self-start max-sm:min-h-11">
              {t.session.directions}
            </a>
          )}
          <PlaceMap tiles={tilesFromEnv(process.env)} point={place.point} label={w.map(place.name)} />
        </CardBody>
      </Card>
      <Card>
        <CardBody className="gap-2">
          <Heading level={2} size={6}>{w.contact}</Heading>
          {place.contactName && <span className="font-semibold">{place.contactName}</span>}
          <ContactLines phone={place.phone} name={place.contactName ?? place.name} words={words} />
        </CardBody>
      </Card>
    </>
  );
  return (
    <RecordPage titleId="place-name" crumbs={[{ label: w.partnersTitle, href: "/community-partners" }, { label: place.name }]}>
      <RecordHeader titleId="place-name" title={place.name} photo={<PersonAvatar name={place.name} size="lg" shape="rounded" label={false} />} facts={facts || undefined} actions={place.type && <AddLogLink start={{ facility: place.id }} label={t.serviceLogs.add} />} />
      <WhyHere place={place} words={words} />
      {place.type ? (
        <RecordColumns
          sideFirst
          main={
            <>
              <MineHere clients={place.clients} today={place.today} words={words} />
              <section aria-labelledby="coming" className="flex flex-col gap-3">
                <Heading level={2} size={5} id="coming">{w.comingUp}</Heading>
                <Card className="overflow-hidden">
                  {booked.length ? (
                    <List aria-labelledby="coming">
                      {booked.map((b) => {
                        const e = entryOf(b, words);
                        return (
                          <ListRow key={e.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <Link href={e.href} className="row-link font-semibold text-base-content no-underline">{f.label(f.dayTime(whenOf(b), place.today))}</Link>
                              <span className="text-sm text-secondary">{b.kind === "visit" ? `${e.who} · ${b.visit.service.name}` : e.what}</span>
                            </span>
                            {e.state && <StateLabel {...e.state} />}
                            <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                          </ListRow>
                        );
                      })}
                    </List>
                  ) : (
                    <CardBody>
                      <p className="text-sm text-secondary">{w.noComing}</p>
                    </CardBody>
                  )}
                </Card>
              </section>
              {notes && <NotesCard notes={notes} base={`/community-partners/${id}`} who words={words} />}
              <OthersHere clients={place.clients} words={words} />
            </>
          }
          side={sideCards}
        />
      ) : (
        <div className="flex max-w-3xl flex-col gap-page">{sideCards}</div>
      )}
    </RecordPage>
  );
}
