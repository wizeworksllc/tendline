import { notFound } from "next/navigation";
import { APPROVAL_VIEWS } from "@tendline/contracts";
import { getVisit, getVisitNote } from "@/app/visits/data";
import { getAiAvailable } from "@/lib/api";
import { rights } from "@/lib/rights";
import { openLogHref } from "@/lib/service-logs";
import { currentUser } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { listApprovals } from "./data";
import { LogRecord } from "./log-record";
import { queueOf } from "./waiting";

/**
 * D-148: one service log in its panel. `back`: the list behind it, or null over another page.
 * APPR-02: from a list, a decision opens the next log waiting, so review keeps its pace; from another page it closes.
 */
export async function OpenLog({ id, view: raw, back }: { id: string; view: string | undefined; back: string | null }) {
  const visit = await getVisit(id);
  if (!visit) notFound();
  const queue = queueOf(visit.status, visit.history.at(-1));
  const deciding = queue === "review";
  const started = !["scheduled", "cancelled", "missed"].includes(visit.status);
  const [note, can, user, today] = await Promise.all([started ? getVisitNote(id) : null, rights(), currentUser(), readerToday()]);
  const view = APPROVAL_VIEWS.find((v) => v === raw);
  const [waiting, ai] = await Promise.all([deciding && can.approve && view ? listApprovals({ view: "review" }) : null, deciding && note?.note ? getAiAvailable() : false]);
  const at = waiting?.items.findIndex((v) => v.id === id) ?? -1;
  const after = waiting && at >= 0 ? (waiting.items[at + 1] ?? waiting.items[at - 1]) : undefined;
  return (
    <LogRecord key={id} visit={visit} note={note} queue={queue} next={after ? openLogHref(after.id, { view: view!, listed: back !== null }) : back} back={back} today={today} can={can} ai={ai} mine={user?.id === visit.staff.id} />
  );
}
