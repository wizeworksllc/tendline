"use client";

import { useRouter } from "next/navigation";
import type { VisitDetail, VisitTrip } from "@tendline/contracts";
import { VisitCosts } from "@tendline/ui/visit-costs";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";

/** Where the drive to a visit began, when it was another visit or a facility. */
export const cameFrom = (trip: VisitTrip | null): string | null => (trip?.fromClient ? clientName(trip.fromClient) : (trip?.fromFacility ?? null));

/** D-164: a visit's miles and expenses, to add, change and delete until they are paid. */
export function LogCosts({ visit }: { visit: VisitDetail }) {
  const router = useRouter();
  const { lang } = useWords();
  return <VisitCosts visit={visit} lang={lang} can own from={cameFrom(visit.trip)} onChanged={() => router.refresh()} />;
}
