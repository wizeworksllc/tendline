// D-37: in dev, tells the WizeLens HUD which trace drew the page. Elsewhere
// it changes nothing.
import { NextResponse } from "next/server";
import { withHudTiming } from "@tendline/adapter-hud";

export function proxy() {
  return withHudTiming(NextResponse.next());
}

export const config = {
  // Pages only: not Next's own files and dev tools, or any file with an extension.
  matcher: ["/((?!api/|_next/|__nextjs|\\.well-known/|brand/|.*\\..*).*)"],
};
