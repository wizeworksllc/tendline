import type { PublicReferralSent, PublicSite } from "@tendline/contracts";

/**
 * REF-01: the form is for Regional Center service coordinators and names a center.
 * An agency with no center (one that bills homes and programs itself) takes no
 * referral, so its website offers none.
 */
export const takesReferrals = (site: Pick<PublicSite, "regionalCenters">) => site.regionalCenters.length > 0;

/** The cookie that carries a sent referral to its confirmation page: never a URL. */
export const SENT_COOKIE = "referral_sent";

export type SentReferral = PublicReferralSent & { email: string | null };
