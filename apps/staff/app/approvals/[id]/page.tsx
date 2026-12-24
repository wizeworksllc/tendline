import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { APPROVAL_VIEWS } from "@tendline/contracts";
import { getVisit, getVisitNote } from "@/app/visits/data";
import { getAiAvailable } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { LOGS } from "@/lib/service-logs";
import { currentUser } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { listApprovals } from "../data";
import { LogRecord } from "../log-record";
import { queueOf } from "../waiting";

// The tab title stays generic: the individual's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.serviceLogs.one };
}

/** D-146: one service log. `?view=` is the list it was opened from, where the breadcrumb goes back to. */
export default async function ServiceLogPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const [{ id }, { view: raw }] = await Promise.all([params, searchParams]);
  const visit = await getVisit(id);
  if (!visit) notFound();
  const queue = queueOf(visit.status, visit.history.at(-1));
  const deciding = queue === "review";
  const started = !["scheduled", "cancelled", "missed"].includes(visit.status);
  const [note, can, user, today] = await Promise.all([started ? getVisitNote(id) : null, rights(), currentUser(), readerToday()]);
  const view = APPROVAL_VIEWS.find((v) => v === raw);
  const back = view ? `${LOGS}?view=${view}` : LOGS;
  // APPR-02: a decision opens the next log waiting, so review keeps its pace.
  const [waiting, ai] = await Promise.all([deciding && can.approve ? listApprovals({ view: "review" }) : null, deciding && note?.note ? getAiAvailable() : false]);
  const at = waiting?.items.findIndex((v) => v.id === id) ?? -1;
  const after = waiting && at >= 0 ? (waiting.items[at + 1] ?? waiting.items[at - 1]) : undefined;
  return (
    <LogRecord visit={visit} note={note} queue={queue} next={after ? `${LOGS}/${after.id}?view=review` : back} back={back} today={today} can={can} ai={ai} mine={user?.id === visit.staff.id} />
  );
}
