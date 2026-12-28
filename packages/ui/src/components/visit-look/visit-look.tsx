import type { VisitStage } from "@tendline/contracts";
import { AlertTriangle, Check, Clock, X } from "../../icons";

type Look = "booked" | "now" | "attention" | "done" | "off";

/** Late, missed and a log to write or to fix need someone; the rest go from booked to done. */
export const LOOK_OF: Record<VisitStage, Look> = {
  booked: "booked",
  late: "attention",
  now: "now",
  log: "attention",
  review: "done",
  sent_back: "attention",
  approved: "done",
  billed: "done",
  missed: "attention",
  cancelled: "off",
};

/**
 * D-168: a visit on a calendar is one solid colour, from the agency's own two colours (tile-colors.ts): light main for
 * booked, the accent for now, a stronger light main for done. Amber is the same for every agency. Never a stripe on one
 * edge (do-not-do.md).
 */
const VISIT_COLOR: Record<Look, string> = { // slop-ok: colour classes, not words
  booked: "bg-tile-step text-tile-step-content",
  now: "bg-tile-now text-tile-now-content",
  attention: "bg-tile-short text-tile-short-content",
  done: "bg-tile-approved text-tile-approved-content",
  off: "bg-tile-none text-tile-none-content",
};
export const visitColor = (stage: VisitStage) => VISIT_COLOR[LOOK_OF[stage]];

const ICON = { booked: null, now: Clock, attention: AlertTriangle, done: Check, off: X } as const;

/** The stage in words with its icon, in the colour of the visit it is on, so colour never says it alone. */
export function VisitStageLine({ stage, text }: { stage: VisitStage; text: string }) {
  const Icon = ICON[LOOK_OF[stage]];
  return (
    <span className="flex min-w-0 max-w-full items-center gap-1 text-xs font-semibold">
      {Icon && <Icon aria-hidden className="size-3.5 flex-none" />}
      <span className="min-w-0 truncate">{text}</span>
    </span>
  );
}
