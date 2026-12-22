import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { getVisit, getVisitGoals, getVisitNote, visitOptions } from "../data";
import { VisitRecord } from "../visit-record";

interface Props {
  params: Promise<{ id: string }>;
}

// The tab title stays generic: the client's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.record.title };
}

export default async function VisitPage({ params }: Props) {
  const visit = await getVisit((await params).id);
  if (!visit) notFound();
  const [options, note, user, can, goals] = await Promise.all([
    visit.status === "scheduled" ? visitOptions() : null,
    visit.status === "scheduled" || visit.status === "cancelled" || visit.status === "missed" ? null : getVisitNote(visit.id),
    currentUser(),
    rights(),
    visit.checkIn ? getVisitGoals(visit.id) : null,
  ]);
  return <VisitRecord visit={visit} staff={options?.staff ?? []} facilities={options?.facilities ?? []} zone={options?.timesZone ?? null} note={note} goals={goals?.items ?? []} me={user?.id ?? null} canApprove={can.approve} canServiceLog={can.see.serviceLog} />;
}
