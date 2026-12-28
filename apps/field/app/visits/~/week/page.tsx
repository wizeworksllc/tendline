import { CalendarScreen, type CalendarAsked } from "@/components/visits/calendar";
import { getWords } from "@/lib/lang";

export async function generateMetadata() {
  return { title: (await getWords()).t.schedule.title };
}

/** D-169, SCHED-05: the person's own visits and facility sessions in one week (lib/plain-pages.ts). */
export default async function VisitsByWeekPage({ searchParams }: { searchParams: Promise<CalendarAsked> }) {
  return <CalendarScreen look="week" asked={await searchParams} />;
}
