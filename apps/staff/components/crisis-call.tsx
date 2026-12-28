"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CrisisCall, type CrisisCallRight } from "@tendline/ui/crisis-call";
import type { Lang } from "@tendline/i18n";
import { loadCrisisCall } from "@/app/crisis-call-actions";
import { usePageAddress } from "./page-behind";

/** CRISIS-07: the red Crisis call button's box, for the office app. The individual whose page is open comes first. */
export function StaffCrisisCall(props: { lang: Lang; number: { text: string; href: string } | null; right: CrisisCallRight; children: ReactNode }) {
  const here = /^\/individuals\/([0-9a-f-]{36})(?:\/|$)/.exec(usePageAddress().path)?.[1] ?? null;
  return <CrisisCall {...props} load={loadCrisisCall} here={here} link={Link} />;
}
