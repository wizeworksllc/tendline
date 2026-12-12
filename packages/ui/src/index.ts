/**
 * The Tendline default colours an agency's theme falls back to. Keep these the
 * same as --color-primary, --color-primary-content and --color-accent in
 * tokens/tendline.css.
 */
export const TENDLINE_COLORS = {
  primary: "#3d5afe",
  "primary-content": "#ffffff",
  accent: "#2f45d6",
} as const;
export { contrastRatio, TEXT_CONTRAST_MIN } from "@tendline/contracts";
export { initials } from "./initials.ts";
