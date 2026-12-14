import { customColorCss, themeTokenCss } from "@wizeworks/silicaui-html/theme";
import type { Theme } from "@wizeworks/silicaui-html";
import { contrastRatio, ON_PRIMARY_TEXT, TEXT_CONTRAST_MIN, type Branding } from "@tendline/contracts";
import { TENDLINE_COLORS } from "./index.ts";

/**
 * TEN-03, PLAT-01 (D-60): the text colour on the agency's primary colour. The
 * one its theme sets when that reads (4.5:1); else white or near-black,
 * whichever reads better. Saving colours on Settings: Branding already picks
 * it, but a theme from a tenant file may set the primary alone, or a pair that
 * does not read, and the sign-in panel and every primary button sit on it.
 * A colour that is not hex cannot be checked and is left as the theme set it.
 */
export function primaryContentFor(tokens: Record<string, string>): string {
  const primary = tokens["--color-primary"] ?? TENDLINE_COLORS.primary;
  const set = tokens["--color-primary-content"] ?? TENDLINE_COLORS["primary-content"];
  const ratio = contrastRatio(primary, set);
  if (ratio === null || ratio >= TEXT_CONTRAST_MIN) return set;
  return [...ON_PRIMARY_TEXT].sort((a, b) => (contrastRatio(primary, b) ?? 0) - (contrastRatio(primary, a) ?? 0))[0]!;
}

/**
 * TEN-03: the colour a phone's browser bar takes (the theme-color meta tag and
 * an install file's theme_color): the agency's primary colour, or Tendline's
 * when the agency has none or set one that is not hex.
 */
export function agencyThemeColor(branding: Pick<Branding, "theme"> | null): string {
  const primary = branding?.theme.tokens?.["--color-primary"];
  return typeof primary === "string" && contrastRatio(primary, "#FFFFFF") !== null ? primary.trim() : TENDLINE_COLORS.primary;
}

/**
 * The agency's theme as CSS for [data-theme="tenant"]. Tokens the agency did
 * not set fall through to the Tendline default (@tendline/ui/tendline.css),
 * except the text on the primary colour, which is always one that reads.
 * `<` is escaped so a stored value can never close the <style> element.
 */
export function tenantCss(branding: Pick<Branding, "theme">): string {
  const { tokens: own = {}, dark, fonts } = branding.theme;
  const tokens = { ...own, "--color-primary-content": primaryContentFor(own) };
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
