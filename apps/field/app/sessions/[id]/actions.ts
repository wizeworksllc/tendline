"use server";

import type { ApiError, CheckOutRequest, FacilitySession } from "@tendline/contracts";
import { api } from "@/lib/api";

export type SessionResult = { session: FacilitySession; error: null } | { session: null; error: string };

async function send(path: string, body: CheckOutRequest): Promise<SessionResult> {
  const res = await api(path, { method: "POST", body: JSON.stringify(body) });
  if (res.status === 400) return { session: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST ${path} failed with ${res.status}`);
  return { session: (await res.json()) as FacilitySession, error: null };
}

/** VISIT-10: check in at the facility. No visit code: the location is checked against its address. */
export async function sessionCheckIn(id: string, body: CheckOutRequest): Promise<SessionResult> {
  return send(`/facility-sessions/${id}/check-in`, body);
}

/** VISIT-10: end the session. There is no note, so it is done. */
export async function sessionCheckOut(id: string, body: CheckOutRequest): Promise<SessionResult> {
  return send(`/facility-sessions/${id}/check-out`, body);
}
