// VISIT-12: the install file, so the consultant app goes on a phone's home
// screen under the agency's own name and mark (white-label: nothing about the
// agency is fixed here). It names no person and no client.
import { agencyThemeColor } from "@tendline/ui/theme";
import { getBranding } from "@/lib/api";

export async function GET() {
  const branding = await getBranding();
  if (!branding) return new Response("Not found", { status: 404 });
  const name = branding.displayName;
  const icons = branding.mark
    ? [{ src: branding.mark, sizes: "any", purpose: "any" }]
    : [
        { src: "/brand/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        { src: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any" },
      ];
  const manifest = {
    name,
    short_name: branding.shortName ?? name,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: agencyThemeColor(branding),
    lang: branding.defaultLanguage,
    icons,
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=300" },
  });
}
