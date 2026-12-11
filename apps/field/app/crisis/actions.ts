"use server";

import type { ApiError, CrisisCall, CrisisCallInput } from "@tendline/contracts";
import { api } from "@/lib/api";

export type CallResult = { call: CrisisCall; error: null } | { call: null; error: string };

/** CRISIS-02: log the call the consultant just took. A refusal comes back as words to show. */
export async function logCall(body: CrisisCallInput): Promise<CallResult> {
  const res = await api("/crisis-calls", { method: "POST", body: JSON.stringify(body) });
  if (res.status === 400) return { call: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST /crisis-calls failed with ${res.status}`);
  return { call: (await res.json()) as CrisisCall, error: null };
}
