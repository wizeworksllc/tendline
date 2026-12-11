import { redirect } from "next/navigation";
import { AppBar } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { myVisit } from "@/lib/visit";
import { Scanner } from "./scanner";
import { SiteCheckIn } from "./site-check-in";

export async function generateMetadata() {
  return { title: (await getWords()).t.checkin.title };
}

export default async function CheckInPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, { t }] = await Promise.all([myVisit(id), getWords()]);
  if (mine.visit.status !== "scheduled") redirect(`/visits/${id}`);
  return (
    <>
      <AppBar start={<BackLink href={`/visits/${id}`} label={t.checkin.backToVisit} />} title={t.checkin.title} />
      {mine.visit.facility ? <SiteCheckIn mine={mine} facility={mine.visit.facility.name} /> : <Scanner mine={mine} />}
    </>
  );
}
