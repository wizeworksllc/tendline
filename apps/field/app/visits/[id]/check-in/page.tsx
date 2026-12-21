import { redirect } from "next/navigation";
import { CallCard, LastVisitCard } from "@/components/visit/side-cards";
import { StepBar } from "@/components/visit/step-bar";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { myVisit } from "@/lib/visit";
import { Scanner } from "./scanner";
import { SiteCheckIn } from "./site-check-in";

export async function generateMetadata() {
  return { title: (await getWords()).t.checkin.title };
}

/** VISIT-22: check in with the visit code, or at a facility with the location alone. */
export default async function CheckInPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, branding, words] = await Promise.all([myVisit(id), getBranding(), getWords()]);
  if (mine.visit.status !== "scheduled") redirect(`/visits/${id}`);
  const { t } = words;
  return (
    <>
      <StepBar mine={mine} title={t.checkin.title} short={t.checkin.barTitle} back={{ href: `/visits/${id}`, label: t.checkin.backToVisit, text: t.visit.title }} crisisLine={branding!.crisisLineNumber} words={words} />
      {mine.visit.facility ? (
        <SiteCheckIn
          mine={mine}
          facility={mine.visit.facility.name}
          side={
            <>
              <LastVisitCard note={mine.lastNote} clientId={mine.visit.client.id} from={`/visits/${id}/check-in`} words={words} />
              <CallCard mine={mine} words={words} />
            </>
          }
        />
      ) : (
        <Scanner mine={mine} calls={<CallCard mine={mine} words={words} atDoor />} />
      )}
    </>
  );
}
