"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { CrisisCall, type CrisisCallRight } from "@tendline/ui/crisis-call";
import type { Lang } from "@tendline/i18n";
import { loadCrisisCall } from "@/app/crisis-call-actions";
import { callHref, callSeconds } from "@/lib/crisis-call";
import { useOpenCalls } from "@/lib/open-calls";
import { usePageAddress } from "../page-behind";

/** CRISIS-07: the red Crisis call button's box, for the consultant app. A call kept on this device turns the button into the way back to it. */
export function FieldCrisisCall({ me, ...props }: { me: string; lang: Lang; number: { text: string; href: string } | null; right: CrisisCallRight; children: ReactNode }) {
  const here = /^\/individuals\/([0-9a-f-]{36})(?:\/|$)/.exec(usePageAddress().path)?.[1] ?? null;
  const call = useOpenCalls(me)[0];
  const running = useMemo(() => {
    if (!call) return null;
    const ticking = call.stage === "call" && call.phoneCall?.seconds == null;
    return { href: callHref(call), startedAt: call.openedAt, endedSeconds: ticking ? null : callSeconds(call, Date.now()) };
  }, [call]);
  return <CrisisCall {...props} load={loadCrisisCall} here={here} running={running} link={Link} />;
}
