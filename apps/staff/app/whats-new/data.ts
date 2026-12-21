import type { WhatsNew } from "@tendline/contracts";
import { api } from "@/lib/api";

export async function getWhatsNew(): Promise<WhatsNew["releases"]> {
  const res = await api("/me/whats-new?app=staff");
  if (!res.ok) throw new Error(`GET /me/whats-new failed with ${res.status}`);
  return ((await res.json()) as WhatsNew).releases;
}
