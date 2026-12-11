"use client";
// D-37: the WizeLens HUD. Reads the dev hub at /_wizelens (Caddy sends it
// there), and shows only to a browser that holds the hub's token: open
// /_wizelens/ on the address once and give it. Off, it renders nothing and
// loads nothing. The browser sends no page data: the hub takes server traces
// only.
import { lazy, Suspense } from "react";

const Provider = lazy(() => import("@wizeworks/lens-react").then((m) => ({ default: m.WizeLensProvider })));

export function Hud({ on }: { on: boolean }) {
  if (!on) return null;
  return (
    <Suspense fallback={null}>
      <Provider endpoint="/_wizelens" hud="auto" capturePages={false} captureConsole={false} resolveFrames={false} />
    </Suspense>
  );
}
