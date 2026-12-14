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
export function StateLabel({ text, tone }: { text: string; tone: Tone }) {
  if (tone === "muted") {
    return (
      <Badge color="neutral" variant="soft" className="shrink-0 whitespace-nowrap">
        <Clock aria-hidden />
        {text}
      </Badge>
    );
  }
  const Icon = tone === "ok" ? CircleCheck : AlertTriangle;
  return (
    <Badge color={tone === "ok" ? "success" : tone} variant="soft" className="shrink-0 whitespace-nowrap">
      <Icon aria-hidden />
      {text}
    </Badge>
  );
}
