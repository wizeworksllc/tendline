import { Badge } from "@wizeworks/silicaui-react";
import type { VisitSummary } from "@tendline/contracts";
import type { FieldWords } from "@tendline/i18n";
import { AlertTriangle, CircleCheck, Clock } from "@tendline/ui/icons";

export type Tone = "ok" | "warning" | "error" | "muted";

/**
 * Where a visit stands, in the six fixed status words (components.md):
 * Waiting for you means the consultant still owes the signed note.
 */
export function visitState(v: Pick<VisitSummary, "status" | "checkOut">, state: FieldWords["state"]): { text: string; tone: Tone } {
  switch (v.status) {
    case "scheduled":
      return { text: state.scheduled, tone: "muted" };
    case "in_progress":
      return v.checkOut ? { text: state.waitingForYou, tone: "warning" } : { text: state.inProgress, tone: "muted" };
    case "sent_back":
      return { text: state.waitingForYou, tone: "warning" };
    case "submitted":
      return { text: state.needsReview, tone: "muted" };
    default:
      return { text: state.verified, tone: "ok" };
  }
}

/**
 * The tone for a visit's own status word (terms().visitStatus), in the same colours as Today
 * and the office app: done and paid are green, sent back is red, missed is amber, the rest grey.
 */
export function statusTone(status: VisitSummary["status"]): Tone {
  switch (status) {
    case "approved":
    case "billed":
    case "locked":
      return "ok";
    case "sent_back":
      return "error";
    case "missed":
      return "warning";
    default:
      return "muted";
  }
}

/** A state as an icon plus words, never colour alone. */
export function StateLabel({ text, tone, size }: { text: string; tone: Tone; size?: "sm" }) {
  if (tone === "muted") {
    return (
      <Badge size={size} color="neutral" variant="soft" className="shrink-0 whitespace-nowrap">
        <Clock aria-hidden />
        {text}
      </Badge>
    );
  }
  const Icon = tone === "ok" ? CircleCheck : AlertTriangle;
  return (
    <Badge size={size} color={tone === "ok" ? "success" : tone} variant="soft" className="shrink-0 whitespace-nowrap">
      <Icon aria-hidden />
      {text}
    </Badge>
  );
}

/**
 * A visit not checked into 15 minutes after its start (VISIT-01), as Today says it:
 * "Late · was due 8:30 AM" (`home.late`), amber icon and words. Today and every check-in screen use this one.
 */
export function LateLine({ text }: { text: string }) {
  return (
    <span className="flex items-center gap-1.5 text-sm font-semibold">
      <AlertTriangle aria-hidden className="size-4 shrink-0 text-warning" />
      {text}
    </span>
  );
}
