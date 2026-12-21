// Every email Tendline sends (PLAT-10, D-38). A caller names a template and
// gives its data; the words, the look and the plain-text twin live here.
export { mailBrand, type BrandInput, type MailBrand, type MailColors } from "./brand.ts";
export type { Block } from "./blocks.ts";
export { TENDLINE_BRAND, mailLanguage, render, sendMail, wordsOf, type Audience, type Built, type RenderContext, type Rendered, type SendOptions, type Template } from "./render.ts";
export { signInCode } from "./templates/sign-in-code.ts";
export { portalInvite } from "./templates/portal-invite.ts";
export { toSign } from "./templates/to-sign.ts";
export { referralAnswer } from "./templates/referral-answer.ts";
export { referralReceived } from "./templates/referral-received.ts";
export { supportAccess, type SupportAccessData } from "./templates/support-access.ts";
export { newReferral } from "./templates/new-referral.ts";
export { newMessage } from "./templates/new-message.ts";
export { setPassword } from "./templates/set-password.ts";
export { courseFamily, courseStaff } from "./templates/course.ts";
export { contentNew } from "./templates/content-new.ts";
export { invoice, type InvoiceData } from "./templates/invoice.ts";
export { invoiceReminder, type InvoiceReminderData } from "./templates/invoice-reminder.ts";
export { notices, type NoticeItem, type NoticesData } from "./templates/notices.ts";
export { reportReady } from "./templates/report-ready.ts";
export { walkthroughRequest, type WalkthroughRequestData } from "./templates/walkthrough-request.ts";
export { releaseOut, type ReleaseOutData } from "./templates/release-out.ts";
export { releaseNotes, type ReleaseNotesData } from "./templates/release-notes.ts";
export { domainSteps, type DomainStepsData } from "./templates/domain-steps.ts";
