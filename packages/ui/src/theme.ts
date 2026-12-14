import { customColorCss, themeTokenCss } from "@wizeworks/silicaui-html/theme";
import type { Theme } from "@wizeworks/silicaui-html";
import type { Branding } from "@tendline/contracts";

/**
 * The agency's theme as CSS for [data-theme="tenant"]. Tokens the agency did
 * not set fall through to the Tendline default (@tendline/ui/tendline.css).
 * `<` is escaped so a stored value can never close the <style> element.
 */
export function tenantCss(branding: Branding): string {
  const { tokens = {}, dark, fonts } = branding.theme;
  const theme: Theme = { name: "tenant", tokens, ...(dark && { dark }), ...(fonts && { fonts }) };
  const css = themeTokenCss(theme, '[data-theme="tenant"]', "light") + customColorCss(theme);
  return css.replace(/</g, "\\3c ");
}

/** Google Fonts URL for the platform faces plus the agency's own, if it chose one. */
export function fontsHref(branding: Branding): string {
  const families = ["DM Sans:wght@400;600;700", "DM Mono:wght@400"];
  const sans = branding.theme.fonts?.sans;
  if (sans?.source === "google" && sans.family !== "DM Sans") {
    families.push(`${sans.family}:wght@${(sans.weights ?? [400, 600, 700]).join(";")}`);
  }
  const query = families.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}`).join("&");
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

/**
 * TEN-03, WEB-08: the browser tab and home screen icons. The agency's own
 * icon once it uploads one, else Tendline's. A phone's
 * home screen takes a picture, not a drawing (SVG).
 */
export function agencyIcons(branding: Branding | null): { icon: string; apple: string } {
  return {
    icon: branding?.mark ?? "/brand/favicon.svg",
    apple: branding?.homeScreenIcon ?? "/brand/apple-touch-icon.png",
  };
}
