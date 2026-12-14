import { Badge } from "@wizeworks/silicaui-react";
import { AlertTriangle, CircleCheck, CircleX, Clock } from "@tendline/ui/icons";

/**
 * ok: fine. waiting: on its way, nothing to do yet. warning: act soon. error: blocks work now. muted: over, no action.
 * D-65: every state in a status column is this badge, muted ones too (a soft grey badge, never bold text).
 */
export type Tone = "ok" | "waiting" | "warning" | "error" | "muted";

const COLOR = { ok: "success", waiting: "info", warning: "warning", error: "error" } as const;
const ICON = { ok: CircleCheck, waiting: Clock, warning: AlertTriangle, error: CircleX } as const;

/** A long state wraps on a narrow screen instead of running past its card. */
const FIT = "h-auto min-h-5 max-w-full justify-start whitespace-normal py-0.5 text-left leading-snug";

/**
 * A state as an icon plus words, never colour alone. size sm: in a narrow tile, as on the week board.
 * note: the date or amount that goes with the state ("since Nov 10", "$150.00 owed"), as small text beside the badge,
 * so the badge itself stays one or two words (D-62).
 */
export function StateLabel({ text, tone, size, note }: { text: string; tone: Tone; size?: "sm"; note?: string | null }) {
  const Icon = tone === "muted" ? null : ICON[tone];
  const badge =
    // A quiet state is still a badge, soft grey, so a status column never mixes badges with bold text (D-62, D-65).
    tone === "muted" ? (
      <Badge color="neutral" variant="soft" size={size} className={FIT}>{text}</Badge>
    ) : (
      <Badge color={COLOR[tone]} variant="soft" size={size} className={FIT}>
        {Icon && <Icon aria-hidden />}
        {text}
      </Badge>
    );
  if (!note) return badge;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      {badge}
      <span className="text-xs text-secondary whitespace-nowrap">{note}</span>
    </span>
  );
}
