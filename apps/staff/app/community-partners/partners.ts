// VISIT-17: one list from the two records that already exist: the places
// (facilities) and the customers billed directly (private pay). A place whose
// bills go to a customer shows once, as the place.
import type { CustomerSummary, Facility, PartnerKind } from "@tendline/contracts";

export type Partner = { facility: Facility; customer: null } | { facility: null; customer: CustomerSummary };

const nameOf = (p: Partner) => (p.facility ?? p.customer).name;
const activeOf = (p: Partner) => (p.facility ?? p.customer).active;

/** Active partners first, each group by name. */
export function partnersOf(facilities: Facility[], customers: CustomerSummary[]): Partner[] {
  const placed = new Set(facilities.map((f) => f.customer?.id));
  return [
    ...facilities.map((facility): Partner => ({ facility, customer: null })),
    ...customers.filter((c) => !placed.has(c.id)).map((customer): Partner => ({ facility: null, customer })),
  ].sort((a, b) => Number(activeOf(b)) - Number(activeOf(a)) || nameOf(a).localeCompare(nameOf(b)));
}

/** Private pay is everyone billed directly: a customer, or a place linked to one. */
export const inKind = (p: Partner, kind: PartnerKind): boolean =>
  kind === "private_pay" ? p.customer !== null || p.facility.customer !== null : p.facility?.type === kind;
