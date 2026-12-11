// Every email Tendline sends (PLAT-10, D-38). A caller names a template and
// gives its data; the words, the look and the plain-text twin live here.
export { mailBrand, type BrandInput, type MailBrand, type MailColors } from "./brand.ts";
export type { Block } from "./blocks.ts";
export { mailLanguage, render, sendMail, type Audience, type Built, type Rendered, type SendOptions, type Template } from "./render.ts";
export { signInCode } from "./templates/sign-in-code.ts";
export { portalInvite } from "./templates/portal-invite.ts";
export { toSign } from "./templates/to-sign.ts";
export { referralReceived } from "./templates/referral-received.ts";
export { supportAccess, type SupportAccessData } from "./templates/support-access.ts";
