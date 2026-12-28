import { notFound } from "next/navigation";
import { VISIT_PAGE_VIEWS } from "@tendline/contracts";
import { rights } from "@/lib/rights";
import { openLogHref } from "@/lib/service-logs";
import { currentUser } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { getVisit, getVisitGoals } from "./data";
import { listVisitPage } from "./log-data";
import { VisitPanel } from "./visit-panel";
import { queueOf } from "./waiting";

/**
 * D-152, D-169: one visit in its panel. APPR-02: from the list (`view`), a decision opens the next log waiting, so
 * review keeps its pace; from another page it closes.
 */
export async function OpenVisit({ id, view: raw }: { id: string; view: string | undefined }) {
  const visit = await getVisit(id);
  if (!visit) notFound();
  const queue = queueOf(visit.status, visit.history.at(-1));
  const [can, user, today, goals] = await Promise.all([rights(), currentUser(), readerToday(), visit.checkIn && !visit.note ? getVisitGoals(id) : null]);
  const view = VISIT_PAGE_VIEWS.find((v) => v === raw);
  const waiting = queue === "review" && can.approve && view ? await listVisitPage({ view: "review", size: "100" }) : null;
  const at = waiting?.items.findIndex((v) => v.id === id) ?? -1;
  const after = waiting && at >= 0 ? (waiting.items[at + 1] ?? waiting.items[at - 1]) : undefined;
  return <VisitPanel key={id} visit={visit} goals={goals?.items ?? []} queue={queue} next={after ? openLogHref(after.id, { view }) : null} today={today} can={can} me={user?.id ?? null} />;
}
