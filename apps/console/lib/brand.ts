// D-32: the console carries Tendline's own brand, never an agency's. The
// shared sign-in frame takes a Branding; this is Tendline's, from /brand
// (copied to public/brand by scripts/copy-brand.mjs).
import type { Branding } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";

export const TENDLINE: Branding = {
  tenantSlug: "tendline",
  domainKind: "app",
  defaultLanguage: "en",
  displayName: `Tendline ${consoleWords.product.toLowerCase()}`,
  shortName: "Tendline",
  theme: {},
  logoLight: "/brand/tendline-horizontal.svg",
  logoDark: "/brand/tendline-horizontal-reversed.svg",
  mark: "/brand/tendline-symbol.svg",
  wordmarkLight: null,
  wordmarkDark: null,
  homeScreenIcon: null,
  supportEmail: null,
  supportPhone: null,
  crisisLineNumber: null,
  privacyUrl: null,
  termsUrl: null,
  terminology: {},
  signIn: { logoHeight: null, line: null, photo: null },
  fieldApp: null,
};

/** Where an operator lands once signed in: Today, the console's home (D-132). */
export const HOME = "/";
