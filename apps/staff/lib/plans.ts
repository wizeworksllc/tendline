// Words for plan screens (CLIENT-02): where a plan stands, what to do next,
// and what changed since the version it started from.
import type { PlanContent, PlanSummary } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { formatDay, formatShortDay } from "./format";
import { clock } from "./visits";
import { words } from "./words";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Whole days from `from` to `to`, both YYYY-MM-DD. */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Where a plan stands, as words and a tone. A final plan near its review date says so. */
export function planState(p: PlanSummary, today: string): { text: string; tone: Tone } {
  switch (p.status) {
    case "draft":
      return { text: p.version > 1 ? "Draft: review in progress" : "Draft", tone: "muted" };
    case "signing": {
      const left = p.signatures.total - p.signatures.signed;
      return { text: `Waiting for ${plural(left, "signature", "signatures")}`, tone: "warning" };
    }
    case "final": {
      if (!p.reviewDue) return { text: "Final", tone: "ok" };
      const days = daysBetween(today, p.reviewDue);
      if (days < 0) return { text: `Review overdue since ${formatShortDay(p.reviewDue)}`, tone: "error" };
      if (days <= 30) return { text: `Review due ${formatShortDay(p.reviewDue)}`, tone: "warning" };
      return { text: "Final", tone: "ok" };
    }
    case "superseded":
      return { text: words.planStatus.superseded, tone: "muted" };
  }
}

/** What the reader's roles let them do to a plan: write drafts, and record signatures. */
export interface PlanRights {
  write: boolean;
  sign: boolean;
}

/** The one thing to do with a plan in the list; "Open" when the reader may only read it. */
export function planAction(p: PlanSummary, today: string, can: PlanRights): string {
  if (p.status === "draft" && can.write) return "Continue";
  if (p.status === "signing" && can.sign) return "Record signatures";
  if (p.status === "final" && can.write && p.reviewDue && daysBetween(today, p.reviewDue) <= 30) return "Start review";
  return "Open";
}

/** When the plan last moved, in the words that fit its state. */
export function planWhen(p: PlanSummary, today: string): string {
  if (p.status === "signing" && p.sentOn) return `Sent ${formatShortDay(p.sentOn)}`;
  if ((p.status === "final" || p.status === "superseded") && p.finalOn) return `Final since ${formatDay(p.finalOn)}`;
  const { day, time } = p.updatedAt;
  return day === today ? `Edited today, ${clock(time)}` : `Edited ${formatShortDay(day)}`;
}

/** The signatures column: "1 of 3", or a dash when nobody is listed yet. */
export const signatureCount = (p: PlanSummary) => (p.signatures.total ? `${p.signatures.signed} of ${p.signatures.total}` : "None listed");

/** True when a section's words differ from the version this one started from. */
export function changed(key: string, content: PlanContent, previous: PlanContent | null): boolean {
  if (!previous) return false;
  return JSON.stringify(content[key] ?? null) !== JSON.stringify(previous[key] ?? null);
}

/** True when a section has no words yet. */
export const isEmpty = (v: PlanContent[string] | undefined) => v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");
