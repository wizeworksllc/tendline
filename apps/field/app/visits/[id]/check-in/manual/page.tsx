import { redirect } from "next/navigation";
import { CallCard } from "@/components/visit/side-cards";
import { StepBar } from "@/components/visit/step-bar";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { myVisit } from "@/lib/visit";
import { HandScreen } from "./hand-screen";

export async function generateMetadata() {
  return { title: (await getWords()).t.checkin.manual.title };
}

export default async function ManualCheckInPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, branding, words] = await Promise.all([myVisit(id), getBranding(), getWords()]);
  if (mine.visit.status !== "scheduled") redirect(`/visits/${id}`);
  const { t } = words;
  const m = t.checkin.manual;
  return (
    <>
      <StepBar mine={mine} title={m.title} short={m.barTitle} back={{ href: `/visits/${id}/check-in`, label: m.backToScanning, text: t.checkin.title }} crisisLine={branding!.crisisLineNumber} words={words} />
      <HandScreen mine={mine} calls={<CallCard mine={mine} words={words} atDoor={!mine.visit.facility} />} />
    </>
  );
}
