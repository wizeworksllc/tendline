import type { PublicReferralSent } from "@tendline/contracts";

/** The cookie that carries a sent referral to its confirmation page: never a URL. */
export const SENT_COOKIE = "referral_sent";

export type SentReferral = PublicReferralSent & { email: string | null };
