import type { BrandingSettings } from "@tendline/contracts";
import { api } from "@/lib/api";

/** TEN-03: the agency's web addresses. The rest of its branding comes with every page (getBranding). */
export async function getBrandingSettings(): Promise<BrandingSettings> {
  const res = await api("/settings/branding");
  if (!res.ok) throw new Error(`GET /settings/branding failed with ${res.status}`);
  return (await res.json()) as BrandingSettings;
}
