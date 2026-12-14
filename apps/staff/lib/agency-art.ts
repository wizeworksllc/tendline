// TEN-03, WEB-08: the agency's logo, icon and wordmark for a PDF this app
// makes (the monthly report). They come as the PNG copies the API keeps for
// email and paper, since a PDF holds no SVG or WebP.
import type { Branding } from "@tendline/contracts";
import { themePrimary, type AgencyArt } from "@tendline/documents";
import { apiRaw } from "@/lib/api";

/** One uploaded image's PNG copy, or undefined for none, or for an image Tendline set elsewhere. */
async function png(src: string | null): Promise<Uint8Array | undefined> {
  if (!src?.startsWith("/media/")) return undefined;
  const res = await apiRaw(`/public${src}?as=email`);
  return res.ok ? new Uint8Array(await res.arrayBuffer()) : undefined;
}

/** The images for light backgrounds, as paper is, and the agency's colour. */
export async function agencyArt(branding: Branding | null): Promise<AgencyArt> {
  if (!branding) return {};
  const [logo, icon, wordmark] = await Promise.all([png(branding.logoLight), png(branding.mark), png(branding.wordmarkLight)]);
  const primary = themePrimary(branding.theme);
  return { ...(logo && { logo }), ...(icon && { icon }), ...(wordmark && { wordmark }), ...(primary && { primary }) };
}
