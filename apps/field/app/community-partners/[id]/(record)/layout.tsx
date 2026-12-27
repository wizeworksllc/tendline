import type { ReactNode } from "react";
import { facilityMapHref } from "@tendline/adapter-map";
import { Navigation } from "@tendline/ui/icons";
import { hasLists, partnerAt, PlaceFrame } from "@/components/place-record";
import { AddLogLink } from "@/components/service-logs/add-log-link";
import { addressText } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { myPartner } from "@/lib/my-places";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.partnersTitle };
}

/** VISIT-18 (D-91), D-161: the frame of one community partner's page. */
export default async function PartnerLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const [place, words] = await Promise.all([myPartner((await params).id), getWords()]);
  const { t, terms } = words;
  const w = t.places;
  const kind = place.type && terms.facilityType[place.type];
  const address = addressText(place);
  return (
    <PlaceFrame
      at={partnerAt(place.id)}
      name={place.name}
      list={{ label: w.partnersTitle, href: "/community-partners" }}
      facts={[kind && place.city ? w.kindIn(kind, place.city) : (kind ?? place.city), place.privatePay && w.privatePay].filter(Boolean).join(" · ") || undefined}
      actions={
        hasLists(place) && (
          <>
            {/* A facility is a business, so its address may go to a map app. A customer billed directly can be a family's home: never. */}
            {place.addressLine && (
              <a href={facilityMapHref(address)} target="_blank" rel="noopener noreferrer" className="btn max-sm:min-h-11">
                <Navigation aria-hidden />
                {t.session.directions}
              </a>
            )}
            <AddLogLink start={{ facility: place.id }} label={t.serviceLogs.add} />
          </>
        )
      }
      people={hasLists(place) ? place.clients : null}
      words={words}
    >
      {children}
    </PlaceFrame>
  );
}
