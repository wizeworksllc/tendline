import { TimeScreen } from "@/components/time/time-screen";
import { dayParam } from "@/lib/days";
import { getWords } from "@/lib/lang";

export async function generateMetadata() {
  return { title: (await getWords()).t.travel.tabs };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = (v: string | undefined) => (v && UUID.test(v) ? v : undefined);

/** TIME-01 to TIME-03 (D-101): the person's hours by week, the open entry or the form beside them. */
export default async function MyTimePage({ searchParams }: { searchParams: Promise<{ week?: string; open?: string; log?: string }> }) {
  const q = await searchParams;
  const week = dayParam(q.week);
  const log = q.log === "new" ? "new" : id(q.log);
  return <TimeScreen {...(week ? { week } : {})} {...(id(q.open) ? { open: id(q.open)! } : {})} {...(log ? { log } : {})} />;
}
