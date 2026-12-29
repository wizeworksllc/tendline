// VISIT-23, D-161: what stands beside the lists on an individual's Overview.
import { PageNote } from "@tendline/ui/page-note";
import { facilityMapHref, tilesFromEnv } from "@tendline/adapter-map";
import { AlertContent, AlertDescription, AlertTitle } from "@wizeworks/silicaui-react";
import type { MyClient } from "@tendline/contracts";
import { Navigation } from "@tendline/ui/icons";
import { Facts } from "@/components/facts";
import { PlaceMap } from "@/components/place-map";
import { RecordSection } from "@/components/record-parts";
import type { Words } from "@/components/today/next-card";
import { addressText } from "@/lib/individual";

/** CRISIS-01: nobody has written a crisis plan, so the page says what to do instead. */
export function NoCrisisPlanAlert({ words: { t } }: { words: Pick<Words, "t"> }) {
  return (
    <PageNote color="warning">
      <AlertContent>
        <AlertTitle>{t.clients.noCrisisPlan}</AlertTitle>
        <AlertDescription>{t.clients.noCrisisPlanText}</AlertDescription>
      </AlertContent>
    </PageNote>
  );
}

/**
 * Where to find them: the home when the next visit is there, else the facility
 * they are at, else the home. The map is drawn in the app (PLAT-10). Only a
 * facility's address goes to a map app: it is a business.
 */
export function WhereToFind({ k, words: { t } }: { k: MyClient; words: Words }) {
  const w = t.clients;
  const facility = k.next?.visit.location === "home" && !k.next.facility ? null : k.facility;
  const at = facility ?? k.home;
  const name = facility?.name ?? w.home;
  const address = addressText(at);
  return (
    <RecordSection
      id="where"
      title={w.where}
      action={
        facility && address && (
          <a href={facilityMapHref(address)} target="_blank" rel="noopener noreferrer" className="btn btn-sm max-sm:min-h-11">
            <Navigation aria-hidden />
            {t.home.directions}
          </a>
        )
      }
      card={false}
    >
      <Facts rows={[[name, address || <span className="text-secondary">{w.noAddress}</span>]]}>
        {address && <PlaceMap tiles={tilesFromEnv(process.env)} point={at.point} label={w.map(name)} />}
      </Facts>
    </RecordSection>
  );
}
