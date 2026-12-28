import Link from "next/link";
import type { VisitStage } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { LOOK_OF, visitColor, VisitStageLine } from "@tendline/ui/visit-look";
import type { Tone } from "@/components/state-label";
import { clientName } from "@/lib/format";
import type { getWords } from "@/lib/lang";
import { visitPath } from "@/lib/visit";
import type { Booked } from "./data";

const TONE: Record<(typeof LOOK_OF)[VisitStage], Tone> = { booked: "muted", now: "muted", attention: "warning", done: "ok", off: "muted" };
/** The stage as a badge, for a list on white. Booked has none. */
const badge = (stage: VisitStage, says: string | null) => (says ? { text: says, tone: TONE[LOOK_OF[stage]] } : null);

type Words = Awaited<ReturnType<typeof getWords>>;

/** What one booking says wherever it shows: its times, who or where, what, where it opens and its state. */
export function entryOf(b: Booked, { t, terms, f }: Words) {
  if (b.kind === "visit") {
    const v = b.visit;
    const stage = visitStage(v);
    // Booked says nothing: every visit still to come is.
    const says = stage === "booked" ? null : terms.visitStage[stage];
    return {
      id: v.id,
      href: visitPath(v),
      start: f.clock(v.scheduledStart.time),
      range: f.clockRange(v.scheduledStart.time, v.scheduledEnd.time),
      who: clientName(v.client),
      what: [v.service.name, terms.visitLocation[v.location]].join(" · "),
      stage,
      says,
      state: badge(stage, says),
    };
  }
  const s = b.session;
  const stage: VisitStage = s.status === "in_progress" ? "now" : s.status === "done" ? "approved" : "booked";
  const says = stage === "now" ? t.state.inProgress : stage === "approved" ? t.state.done : null;
  return {
    id: s.id,
    href: `/sessions/${s.id}`,
    start: f.clock(s.scheduledStart.time),
    range: f.clockRange(s.scheduledStart.time, s.scheduledEnd.time),
    who: s.facility.name,
    what: [terms.service[s.service], s.topic].filter(Boolean).join(": "),
    stage,
    says,
    state: badge(stage, says),
  };
}

/** One booking in a day of the week, in the colour of where it stands (D-168): all of it opens the visit or session (D-64). */
export function Entry({ booked, words }: { booked: Booked; words: Words }) {
  const e = entryOf(booked, words);
  return (
    <Link href={e.href} className={`flex min-w-0 flex-col items-start gap-0.5 rounded-field px-2 py-1.5 text-sm no-underline hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content ${visitColor(e.stage)}`}>
      <span className="tabular-nums">{e.range}</span>
      <span className="max-w-full truncate font-semibold">{e.who}</span>
      <span className="max-w-full">{e.what}</span>
      {e.says && <VisitStageLine stage={e.stage} text={e.says} />}
    </Link>
  );
}
