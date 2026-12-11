import type { GeneralSettings } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PLAT-07: the agency's own details and its time zone. */
export async function getGeneral(): Promise<GeneralSettings> {
  const res = await api("/settings/general");
  if (!res.ok) throw new Error(`GET /settings/general failed with ${res.status}`);
  return (await res.json()) as GeneralSettings;
}
