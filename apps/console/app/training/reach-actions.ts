"use server";

import type { PlatformCourseCount, PlatformCourseReach } from "@tendline/contracts";
import { api } from "@/lib/api";
import { act } from "@/lib/submit";

const at = (id: string, rest: string) => `/platform/courses/${encodeURIComponent(id)}/${rest}`;

/** LMS-11: who gets the course. Each agency has it, or loses it, before this answers. */
export async function saveReach(id: string, reach: PlatformCourseReach): Promise<string | null> {
  return act(at(id, "reach"), "PUT", reach);
}

/** How many people would get the course by themselves; null when it could not be counted. */
export async function countReach(id: string, reach: PlatformCourseReach): Promise<PlatformCourseCount | null> {
  const q = new URLSearchParams({ all: reach.allAgencies ? "1" : "0", agencies: reach.agencyIds.join(","), roles: reach.staffRoles.join(",") });
  const res = await api(at(id, `reach?${q}`));
  return res.ok ? ((await res.json()) as PlatformCourseCount) : null;
}

export async function sendTo(id: string, tenantId: string): Promise<string | null> {
  return act(at(id, `agencies/${encodeURIComponent(tenantId)}/send`));
}

export async function takeBackFrom(id: string, tenantId: string): Promise<string | null> {
  return act(at(id, `agencies/${encodeURIComponent(tenantId)}/take-back`));
}
