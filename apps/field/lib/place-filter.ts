// VISIT-17, VISIT-18, D-131: the consultant's Regional Centers and community partners by their filters in the address.
import { PARTNER_KINDS, PLACE_WHYS, type MyPartnerRow, type PartnerKind, type PlaceWhy, type WhyMine } from "@tendline/contracts";

/** A partner of a kind: private pay is a customer billed directly, or a place linked to one. */
export const inKind = (p: MyPartnerRow, kind: PartnerKind) => (kind === "private_pay" ? p.privatePay : p.type === kind);

/** The kinds this person's partners have, in the value list's order. */
export const kindsOf = (partners: MyPartnerRow[]) => PARTNER_KINDS.filter((k) => partners.some((p) => inKind(p, k)));

/** Why a place is on the list: the office assigned the person, or their own individuals are there. Either or both. */
export const isWhy = (p: WhyMine, why: PlaceWhy) => (why === "assigned" ? p.assigned : p.mine > 0);

/** The Why filter from the address; anything else is every place. */
export const whyOf = (asked: string | undefined): PlaceWhy | null => PLACE_WHYS.find((w) => w === asked) ?? null;

/** How many places each Why choice holds. */
export const whyCounts = (places: WhyMine[]): Record<PlaceWhy, number> =>
  Object.fromEntries(PLACE_WHYS.map((w) => [w, places.filter((p) => isWhy(p, w)).length])) as Record<PlaceWhy, number>;
