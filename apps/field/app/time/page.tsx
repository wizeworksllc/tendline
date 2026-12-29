import { redirect } from "next/navigation";
import { TimeScreen } from "@/components/time/time-screen";
import { dayParam } from "@/lib/days";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { entryHref } from "@/lib/time";

export async function generateMetadata() {
  const [{ t }, me] = await Promise.all([getWords(), currentUser()]);
  return { title: me?.milesPaid === false ? t.travel.noMiles.tabs : t.travel.tabs };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = (v: string | undefined) => (v && UUID.test(v) ? v : undefined);

/** TIME-01 to TIME-03 (D-101): the person's hours by week. */
export default async function MyTimePage({ searchParams }: { searchParams: Promise<{ week?: string; open?: string; show?: string; sort?: string; size?: string }> }) {
  const q = await searchParams;
  const week = dayParam(q.week);
  // Links from before an entry had its own address.
  if (id(q.open)) redirect(entryHref(id(q.open)!, week));
  return <TimeScreen q={{ week, show: q.show, sort: q.sort, size: q.size }} />;
}
