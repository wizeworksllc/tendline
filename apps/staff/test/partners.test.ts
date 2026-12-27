import { rowMatches } from "@tendline/ui/list-rows";
import { describe, expect, it } from "vitest";
import type { CustomerSummary, FacilitySession, PartnerPlace, SessionToFix } from "@tendline/contracts";
import { inKind, listTodo, partnerText, partnerBadge, partnersOf, partnerTodo, sessionOpens, sessionsFirst } from "../app/community-partners/partners";

const place = (name: string, extra: Partial<PartnerPlace> = {}): PartnerPlace => ({
  id: name,
  name,
  type: "group_home",
  addressLine: "1 Fixture St",
  city: "Fresno",
  zip: "93701",
  phone: null,
  mapped: true,
  radiusMeters: null,
  customer: null,
  active: true,
  clients: 0,
  photoId: null,
  hours: [],
  assigned: [],
  schedule: { next: null, toFix: [] },
  unbilled: 0,
  ...extra,
});
const customer = (name: string, active = true): CustomerSummary => ({
  id: name, name, email: null, termsDays: 30, contactName: null, city: null, active, rates: [], hasRates: false, openCents: 0, overdueCents: 0, dueOn: null, daysLate: 0, unbilled: null,
});
const toFix = (id: string, status: SessionToFix["status"] = "scheduled"): SessionToFix => ({
  id,
  service: "training",
  staff: { id: "s1", name: "Harpreet Mann" },
  scheduledStart: { day: `${new Date().getFullYear()}-12-16`, time: "13:00" },
  status,
});
const names = (list: ReturnType<typeof partnersOf>) => list.map((p) => (p.place ?? p.customer).name);
const OFFICE = { settings: true, billing: true };

describe("VISIT-17 community partners (D-89, D-111)", () => {
  const partners = partnersOf(
    [place("Oak Home", { customer: { id: "Oak Corp", name: "Oak Corp" } }), place("Day Center", { type: "day_program" }), place("Closed Home", { active: false })],
    [customer("Oak Corp"), customer("Alder Agency"), customer("Aged Agency", false)],
  );

  it("VISIT-17 puts the places first, then those who only pay; active ones first in each, by name", () => {
    expect(names(partners)).toEqual(["Day Center", "Oak Home", "Closed Home", "Alder Agency", "Aged Agency"]);
  });

  it("VISIT-17 counts everyone billed directly as private pay, with a place or not", () => {
    expect(names(partners.filter((p) => inKind(p, "private_pay")))).toEqual(["Oak Home", "Alder Agency", "Aged Agency"]);
    expect(names(partners.filter((p) => inKind(p, "group_home")))).toEqual(["Oak Home", "Closed Home"]);
    expect(names(partners.filter((p) => inKind(p, "day_program")))).toEqual(["Day Center"]);
  });

  it("VISIT-17 finds a partner by its name, its city or its assigned staff", () => {
    const [p] = partnersOf([place("Oak Home", { assigned: ["Sofía Cárdenas"] })], []);
    for (const q of ["oak", "FRESNO", "cárdenas", " "]) expect(rowMatches(partnerText(p!), q), q).toBe(true);
    expect(rowMatches(partnerText(p!), "madera")).toBe(false);
  });
});

describe("VISIT-10 what to fix at a partner (D-111)", () => {
  const places = [
    place("Bad Address", { mapped: false }),
    place("Nobody Pays", { unbilled: 2 }),
    place("Missed", { schedule: { next: null, toFix: [toFix("f1"), toFix("f2", "in_progress")] } }),
    place("Paid For", { unbilled: 3, customer: { id: "c", name: "C" } }),
    place("Closed", { active: false, mapped: false }),
  ];

  it("VISIT-10 lists sessions first, then work nobody pays for, then addresses", () => {
    expect(listTodo(places, OFFICE, "en").map((l) => [l.label, l.text, l.act, l.href])).toEqual([
      ["Missed", "Harpreet Mann's training on Dec 16 has no check-in.", "Fix session", "/community-partners/Missed/sessions/f1/fix"],
      ["Missed", "Harpreet Mann's training on Dec 16 has no check-out.", "Fix session", "/community-partners/Missed/sessions/f2/fix"],
      ["Nobody Pays", "2 sessions are done, but nobody is set to pay for them.", "Add payer", "/community-partners/Nobody Pays?open=payer"],
      ["Bad Address", "The map can't find its address, so a check-in there can't be verified.", "Fix address", "/community-partners/Bad Address/edit"],
    ]);
  });

  it("BILL-07 sends Billing to its own Customers page to add a payer, and offers it no change to a place", () => {
    const billing = { settings: false, billing: true };
    expect(listTodo(places, billing, "en").map((l) => l.href)).toEqual([undefined, undefined, "/billing/private-pay/customers", undefined]);
  });

  it("INC-02 puts an incident the office has not reviewed on the partner's own To do", () => {
    const incidents = { open: [{ id: "i1", firstName: "Lucia", lastName: "Amaral", day: `${new Date().getFullYear()}-12-15` }], last90: 2 };
    const [line] = partnerTodo({ facility: place("Oak Home"), incidents }, OFFICE, "en");
    expect(line).toMatchObject({ label: "Incident", text: "Lucia Amaral, Dec 15. The office has not reviewed it yet.", href: "/incidents/i1" });
  });

  it("VISIT-17 shows one badge: a session first, then the payer, then the map", () => {
    const all = { mapped: false, unbilled: 1 };
    expect(partnerBadge(place("A", { ...all, schedule: { next: null, toFix: [toFix("f")] } }), "en")?.text).toBe("No check-in");
    expect(partnerBadge(place("A", all), "en")?.text).toBe("No payer");
    expect(partnerBadge(place("A", { mapped: false }), "en")?.text).toBe("No map");
    expect(partnerBadge(place("A", { ...all, active: false }), "en")?.text).toBe("Inactive");
    expect(partnerBadge(place("A"), "en")).toBeNull();
  });

  it("VISIT-10 D-161 starts with the next session booked, then the newest behind it; a row opens what is left to do with it", () => {
    const s = (id: string, status: FacilitySession["status"], overdue = false, invoice: FacilitySession["invoice"] = null) => ({ id, status, overdue, invoice, facility: { id: "p1" } }) as FacilitySession;
    const booked = [s("done", "done"), s("missed", "scheduled", true), s("next", "scheduled"), s("later", "scheduled")];
    expect(sessionsFirst(booked).map((x) => x.id)).toEqual(["next", "missed", "done", "later"]);
    expect(sessionOpens(booked[1]!, true)).toBe("/community-partners/p1/sessions/missed/fix");
    expect(sessionOpens(booked[2]!, true)).toBe("/community-partners/p1/sessions/next/edit");
    expect(sessionOpens(booked[2]!, false)).toBeNull();
    expect(sessionOpens(s("billed", "done", false, { id: "i1" } as FacilitySession["invoice"]), false)).toBe("/billing/private-pay/i1");
  });
});
