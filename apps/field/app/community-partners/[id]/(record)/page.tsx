import { tilesFromEnv } from "@tendline/adapter-map";
import { CallsSection } from "@/components/call-rows";
import { Facts } from "@/components/facts";
import { PlaceBooked } from "@/components/place-booked";
import { PlaceMap } from "@/components/place-map";
import { phoneRow, whyRow } from "@/components/place-parts";
import { hasLists, partnerAt, PlaceLists } from "@/components/place-record";
import { OwedLogs } from "@/components/record-lists/record-lists";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { addressText } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { myPartner } from "@/lib/my-places";

/**
 * VISIT-18 (D-91), D-161: one community partner: the newest rows of its lists
 * and what this person has booked there, beside who to call and where it is.
 * A customer with no place of its own shows only how to reach them. No
 * amounts: those are the office's. On a phone who to call comes first.
 */
export default async function PartnerOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const [place, words] = await Promise.all([myPartner((await params).id), getWords()]);
  const { t } = words;
  const w = t.places;
  const at = partnerAt(place.id);
  const address = addressText(place);
  const who = place.contactName ? { name: place.contactName, who: place.name } : { name: place.name, who: t.visit.calls.desk, place: true as const };
  const calls = place.phone ? [{ key: "place", ...who, phone: place.phone }] : [];
  const side = (
    <>
      <CallsSection rows={calls} words={words} />
      <RecordSection id="details" title={w.details} card={false}>
        <Facts rows={[[w.address, address || <span className="text-secondary">{w.noAddress}</span>], phoneRow(place.phone, place.name, words), whyRow(place, words)]}>
          <PlaceMap tiles={tilesFromEnv(process.env)} point={place.point} label={w.map(place.name)} />
        </Facts>
      </RecordSection>
    </>
  );
  if (!hasLists(place)) return <div className="flex flex-col gap-page">{side}</div>;
  return (
    <>
      <RecordColumns
        sideFirst
        main={
          <>
            <PlaceLists at={at} people={place.clients} words={words} />
            <PlaceBooked place={place} words={words} />
          </>
        }
        side={side}
      />
      <OwedLogs scope={at.scope} logsHref={`${at.base}/service-logs`} />
    </>
  );
}
