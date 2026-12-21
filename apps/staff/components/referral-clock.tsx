"use client";

import { AlertTriangle, CircleCheck, CircleX, Clock } from "@tendline/ui/icons";
import { clockState, type ClockFields, type ClockTone } from "@/lib/referrals";
import { useWords } from "./lang";

const CLOCK_ICON: Record<ClockTone, { Icon: typeof Clock; className: string }> = {
  overdue: { Icon: CircleX, className: "text-error" },
  soon: { Icon: AlertTriangle, className: "text-warning" },
  running: { Icon: Clock, className: "text-secondary" },
  answered: { Icon: CircleCheck, className: "text-success" },
  late: { Icon: AlertTriangle, className: "text-warning" },
};

/**
 * REF-04: the clock as an icon and words, red when overdue and amber in the last hours.
 * The words wrap in a narrow cell instead of being cut (page review S07: "Answered in 1 h 10 m…").
 */
export function ReferralClock({ r }: { r: ClockFields }) {
  const { lang } = useWords();
  const c = clockState(r, lang);
  const { Icon, className } = CLOCK_ICON[c.tone];
  return (
    <span className="flex min-w-0 items-start gap-2">
      <Icon aria-hidden className={`mt-0.5 size-4 flex-none ${className}`} />
      <span className={`min-w-0 ${c.tone === "overdue" ? "font-semibold text-error" : ""}`}>{c.text}</span>
    </span>
  );
}
