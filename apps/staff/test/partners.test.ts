import { describe, expect, it } from "vitest";
import type { CustomerSummary, Facility } from "@tendline/contracts";
import { inKind, partnersOf } from "../app/community-partners/partners";

const facility = (name: string, extra: Partial<Facility> = {}): Facility => ({
  id: name, name, type: "group_home", addressLine: "1 Fixture St", city: "Fresno", zip: "93701", phone: null, mapped: true, radiusMeters: null, customer: null, active: true, clients: 0, photoId: null, ...extra,
});
const customer = (name: string, active = true): CustomerSummary => ({
  id: name, name, email: null, termsDays: 30, contactName: null, city: null, active, rates: [], hasRates: false, openCents: 0, overdueCents: 0, dueOn: null, daysLate: 0, unbilled: null,
});
const names = (list: ReturnType<typeof partnersOf>) => list.map((p) => (p.facility ?? p.customer).name);

describe("VISIT-17 community partners (D-89)", () => {
  const partners = partnersOf(
    [facility("Oak Home", { customer: { id: "Oak Corp", name: "Oak Corp" } }), facility("Day Center", { type: "day_program" }), facility("Closed Home", { active: false })],
    [customer("Oak Corp"), customer("Alder Agency"), customer("Aged Agency", false)],
  );

  it("VISIT-17 shows a place and the customer it bills to once, active partners first, by name", () => {
    expect(names(partners)).toEqual(["Alder Agency", "Day Center", "Oak Home", "Aged Agency", "Closed Home"]);
  });

  it("VISIT-17 counts everyone billed directly as private pay, with a place or not", () => {
    expect(names(partners.filter((p) => inKind(p, "private_pay")))).toEqual(["Alder Agency", "Oak Home", "Aged Agency"]);
    expect(names(partners.filter((p) => inKind(p, "group_home")))).toEqual(["Oak Home", "Closed Home"]);
    expect(names(partners.filter((p) => inKind(p, "day_program")))).toEqual(["Day Center"]);
  });
});
