import type { VerificationPage } from "@tendline/contracts";
import { api } from "@/lib/api";

/** VISIT-02, APPR-01: the check limits, the approval rules and last month's automatic share. */
export async function getVerification(): Promise<VerificationPage> {
  const res = await api("/settings/verification");
  if (!res.ok) throw new Error(`GET /settings/verification failed with ${res.status}`);
  return (await res.json()) as VerificationPage;
}
