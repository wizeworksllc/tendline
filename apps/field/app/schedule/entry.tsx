import Link from "next/link";
import { StateLabel, visitState } from "@/components/state-label";
import { clientName } from "@/lib/format";
import type { getWords } from "@/lib/lang";
import { visitPath } from "@/lib/visit";
import type { Booked } from "./data";

type Words = Awaited<ReturnType<typeof getWords>>;

/** What one booking says wherever it shows: its times, who or where, what, where it opens and its state. */
export function entryOf(b: Booked, { t, terms, f }: Words) {
  if (b.kind === "visit") {
    const v = b.visit;
    return {
      id: v.id,
      href: visitPath(v),
      start: f.clock(v.scheduledStart.time),
      range: f.clockRange(v.scheduledStart.time, v.scheduledEnd.time),
      who: clientName(v.client),
      what: [v.service.name, terms.visitLocation[v.location]].join(" · "),
      // Scheduled says nothing: every visit still to come is.
      state: v.late ? { text: t.clients.late, tone: "warning" as const } : v.status === "missed" ? { text: terms.visitStatus.missed, tone: "warning" as const } : v.status === "scheduled" ? null : visitState(v, t.state),
    };
  }
  const s = b.session;
  return {
    id: s.id,
    href: `/sessions/${s.id}`,
    start: f.clock(s.scheduledStart.time),
    range: f.clockRange(s.scheduledStart.time, s.scheduledEnd.time),
    who: s.facility.name,
    what: [terms.service[s.service], s.topic].filter(Boolean).join(": "),
    state: s.status === "in_progress" ? { text: t.state.inProgress, tone: "muted" as const } : s.status === "done" ? { text: t.state.done, tone: "ok" as const } : null,
  };
}

/** One booking in a day of the week or the list: all of it opens the visit or session (D-64). */
export function Entry({ booked, words }: { booked: Booked; words: Words }) {
  const e = entryOf(booked, words);
  return (
    <Link href={e.href} className="flex min-w-0 flex-col items-start gap-0.5 rounded-field px-1 py-2 text-sm text-base-content no-underline hover:bg-base-200">
      <span className="text-secondary tabular-nums">{e.range}</span>
      <span className="max-w-full truncate font-semibold">{e.who}</span>
      <span className="text-secondary">{e.what}</span>
      {e.state && <StateLabel {...e.state} size="sm" />}
    </Link>
  );
}
