import { Badge } from "@wizeworks/silicaui-react";
import { AlertTriangle, CircleCheck, CircleX, Clock } from "@tendline/ui/icons";

/** ok: fine. waiting: on its way. warning: act soon. error: blocks work now. muted: nothing to do. */
export type Tone = "ok" | "waiting" | "warning" | "error" | "muted";

const COLOR = { ok: "success", waiting: "info", warning: "warning", error: "error" } as const;
const ICON = { ok: CircleCheck, waiting: Clock, warning: AlertTriangle, error: CircleX } as const;

/** A state as an icon plus words, never colour alone (do-not-do §1), as the staff app shows it. */
export function StateLabel({ text, tone }: { text: string; tone: Tone }) {
  if (tone === "muted") return <Badge color="neutral" variant="soft">{text}</Badge>;
  const Icon = ICON[tone];
  return (
    <Badge color={COLOR[tone]} variant="soft" className="h-auto min-h-5 justify-start whitespace-normal py-0.5 text-left">
      <Icon aria-hidden />
      {text}
    </Badge>
  );
}
