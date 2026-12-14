import { Badge } from "@wizeworks/silicaui-react";
import { AlertTriangle, CircleCheck, CircleX, Clock } from "@tendline/ui/icons";

/** ok: fine. waiting: on its way, nothing to do yet. warning: act soon. error: blocks work now. muted: nothing to do now. */
export type Tone = "ok" | "waiting" | "warning" | "error" | "muted";

const COLOR = { ok: "success", waiting: "info", warning: "warning", error: "error" } as const;
const ICON = { ok: CircleCheck, waiting: Clock, warning: AlertTriangle, error: CircleX } as const;

/** A long state wraps on a narrow screen instead of running past its card. */
const FIT = "h-auto min-h-5 max-w-full justify-start whitespace-normal py-0.5 text-left leading-snug";

/** A state as an icon plus words, never colour alone. size sm: in a narrow tile, as on the week board. */
export function StateLabel({ text, tone, size }: { text: string; tone: Tone; size?: "sm" }) {
  // A quiet state is still a badge, outlined, so a status column never mixes badges with bold text.
  if (tone === "muted") return <Badge variant="outline" size={size} className={FIT}>{text}</Badge>;
  const Icon = ICON[tone];
  return (
    <Badge color={COLOR[tone]} variant="soft" size={size} className={FIT}>
      <Icon aria-hidden />
      {text}
    </Badge>
  );
}
