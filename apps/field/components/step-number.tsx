import { Badge } from "@wizeworks/silicaui-react";

/**
 * One step's number: the same pale circle on the client, visit and full plan screens.
 * quiet: the list around it is an <ol> that already reads the number aloud.
 * strong: the step to do now, on a crisis call.
 */
export function StepNumber({ n, quiet, strong }: { n: number; quiet?: boolean; strong?: boolean }) {
  return (
    <Badge color="primary" {...(strong ? {} : { variant: "soft" as const })} aria-hidden={quiet || undefined} className="size-7 shrink-0 justify-center rounded-full p-0 font-semibold">
      {n}
    </Badge>
  );
}
