import { describe, expect, it } from "vitest";
import type { BillingCenterMonth, CenterPage, CenterWork, InvoiceSummary, RegionalCenterSummary, ServiceGap } from "@tendline/contracts";
import { staffFormat } from "@tendline/i18n";
import { briefWhere, centerBadge, centerTodo, listTodo, monthText, whereLine } from "../app/regional-centers/centers";
import { centsFrom, dollars } from "../lib/format";

const month = (extra: Partial<BillingCenterMonth> = {}): BillingCenterMonth => ({
  center: { id: "c", name: "Fixture Regional Center", shortName: "FRC", layoutChecked: true },
  state: "ready",
  lines: 0,
  held: 0,
  units: 0,
  amountCents: 0,
  invoice: null,
  ...extra,
});

const entered = (enteredOn: string): InvoiceSummary => ({ id: "i", enteredOn, enteredBy: null, lines: 1, units: 1, amountCents: 100, paidCents: null, paidOn: null, paymentNote: null });

const base: RegionalCenterSummary = {
  id: "frc",
  name: "Fixture Regional Center",
  shortName: "FRC",
  counties: ["Kern", "Inyo", "Mono"],
  active: true,
  invoiceMethod: "ebilling",
  worksheetGrouping: "client_authorization",
  unitRounding: "per_visit",
  unitsPeriod: "month",
  layoutCheckedOn: "2026-11-02",
  ebillingNotes: null,
  vendorContactName: null,
  vendorContactPhone: null,
  sirPhone: "661-555-0100",
  sirFax: null,
  sirFormUrl: null,
  activeClients: 3,
  serviceCount: 1,
  serviceKinds: ["fbs"],
  createdAt: "2026-06-01T00:00:00Z",
  updatedAt: "2026-06-01T00:00:00Z",
};
const work = (extra: Partial<CenterWork> = {}): CenterWork => ({ ...base, ending: 0, assigned: [], gaps: [], last: month(), ...extra });
const page = (extra: Partial<CenterPage> = {}): CenterPage => ({
  ...base,
  today: "2026-12-21",
  services: [],
  gaps: [],
  ending: [],
  seen: 2,
  clientsWithOpenAuthorizations: 0,
  counts: { authorizations: 0, invoices: 0 },
  coordinators: [],
  months: ["2026-12", "2026-11", "2026-10"].map((m) => ({ ...month(), month: m })),
  ...extra,
});

const noRate = (visits: number, rated = false): ServiceGap => ({ service: { id: "s1", name: "Parent support" }, needs: "rate", rated, visits, since: visits ? "2026-12-03" : null });
const noForm: ServiceGap = { service: { id: "s2", name: "Consultation" }, needs: "kind", rated: false, visits: 0, since: null };
const all = { settings: true };

describe("Regional Centers: what to do next (PLAT-07, D-114)", () => {
  it("PLAT-07 a center that has everything has nothing to do and no badge", () => {
    expect(listTodo({ lastMonth: "2026-11", items: [work()] }, all, "en")).toEqual([]);
    expect(centerBadge(work(), "2026-11", "en")).toBeNull();
    expect(centerTodo(page(), all, "en")).toEqual([]);
  });

  it("BILL-03 PLAT-07 puts what holds money back first, across every center", () => {
    const items = [
      work({ id: "a", shortName: "AAA", layoutCheckedOn: null }),
      work({ id: "b", shortName: "BBB", gaps: [noForm, noRate(2)] }),
      work({ id: "c", shortName: null, layoutCheckedOn: null, last: month({ lines: 4 }) }),
      work({ id: "d", shortName: "DDD", sirPhone: null }),
      work({ id: "e", shortName: "EEE", serviceCount: 0 }),
      work({ id: "f", shortName: "FFF", serviceCount: 0, active: false, last: null }),
    ];
    expect(listTodo({ lastMonth: "2026-11", items }, all, "en").map((l) => [l.label, l.act, l.href])).toEqual([
      ["BBB", "Add rate", "/regional-centers/b/services/s1/edit"],
      ["Fixture Regional Center", "Check layout", "/regional-centers/c?open=layout"],
      ["BBB", "Set kind", "/regional-centers/b/services/s2/edit"],
      ["AAA", "Check layout", "/regional-centers/a?open=layout"],
      ["EEE", "Add service", "/regional-centers/e/services/new"],
      ["DDD", "Add contact", "/regional-centers/d/contacts"],
    ]);
  });

  it("PLAT-07 a reader who can't change settings sees the line with no button", () => {
    const [line] = listTodo({ lastMonth: "2026-11", items: [work({ gaps: [noRate(1)] })] }, { settings: false }, "en");
    expect(line).toEqual({ key: "frc-rate-s1", label: "FRC", text: "Parent support has no rate, so 1 finished visit can't be billed." });
  });

  it("BILL-03 says it when visits came before the first rate started", () => {
    const [line] = centerTodo(page({ gaps: [noRate(3, true)] }), all, "en");
    expect(line).toMatchObject({ label: "No rate", text: "Parent support has no rate that covers 3 finished visits, so they can't be billed." });
  });

  it("BILL-01 names the month that waits for a layout check", () => {
    const months = [{ ...month(), month: "2026-12" }, { ...month({ lines: 2 }), month: "2026-11" }, { ...month(), month: "2026-10" }];
    expect(centerTodo(page({ layoutCheckedOn: null, months }), all, "en")[0]!.text).toBe("Nobody has checked its invoice layout. Check it before you enter November.");
    expect(centerTodo(page({ layoutCheckedOn: null }), all, "en")[0]!.text).toBe("Nobody has checked its invoice layout.");
  });

  it("AUTH-04 AUTH-06 counts only the authorizations nobody has asked to renew", () => {
    const e = (id: string, endDate: string, asked: boolean) => ({ id, client: { id, firstName: "Sam", lastName: "Fixture" }, service: { name: "Parent support", unit: "hour" as const }, endDate, unitsLeft: 4, unitsPeriod: "month" as const, asked, coordinator: null });
    const ending = [e("1", "2026-12-24", true), e("2", "2026-12-28", false), e("3", "2027-01-04", false)];
    expect(centerTodo(page({ ending }), all, "en")).toEqual([
      { key: "ending-2", label: "2 authorizations end soon", text: "2 authorizations end by Jan 4, 2027. Ask for new ones now.", act: "Show them", href: "/regional-centers/frc/authorizations?view=ending" },
    ]);
    expect(centerTodo(page({ ending: ending.slice(0, 1) }), all, "en")).toEqual([]);
  });

  it("BILL-03 links held visits to their month, and not once the month is entered", () => {
    const invoice = entered("2026-11-04");
    const months = [{ ...month({ held: 1 }), month: "2026-12" }, { ...month({ held: 2 }), month: "2026-11" }, { ...month({ held: 5, invoice }), month: "2026-10" }];
    expect(centerTodo(page({ months }), all, "en").map((l) => [l.text, l.href])).toEqual([
      ["2 visits are held back from the November invoice.", "/billing/frc?view=held&month=2026-11"],
      ["1 visit is held back from the December invoice.", "/billing/frc?view=held"],
    ]);
  });

  it("PLAT-07 badges one thing, and never a missing contact", () => {
    expect(centerBadge(work({ layoutCheckedOn: null, gaps: [noRate(0)] }), "2026-11", "en")?.text).toBe("No rate");
    expect(centerBadge(work({ sirPhone: null }), "2026-11", "en")).toBeNull();
  });
});

describe("Regional Center wording and money (PLAT-07)", () => {
  it("NAV-12 PLAT-07 says which counties a center serves, in both languages", () => {
    expect(whereLine(base, "en")).toBe("FRC, for Kern, Inyo, and Mono counties");
    expect(whereLine({ shortName: null, counties: ["Kern"] }, "en")).toBe("for Kern county");
    expect(whereLine({ shortName: "FRC", counties: [] }, "en")).toBe("FRC");
    expect(whereLine(base, "es")).toBe("FRC, para los condados de Kern, Inyo y Mono");
  });

  it("PLAT-07 shortens a long list of counties in the list", () => {
    expect(briefWhere({ shortName: "CVRC", counties: ["Fresno", "Kings", "Madera", "Merced", "Tulare"] }, "en")).toBe("CVRC · Fresno, Kings, 3 more");
    expect(briefWhere(base, "en")).toBe("FRC · Kern, Inyo, Mono");
  });

  it("BILL-05 says where a month stands with its date", () => {
    const invoice = entered("2026-12-04");
    expect(monthText(month({ invoice }), "en")).toBe("Entered Dec 4");
    expect(monthText(month(), "en")).toBe("Nothing billable");
    expect(monthText(month({ lines: 2, center: { id: "c", name: "F", shortName: null, layoutChecked: false } }), "en")).toBe("Not entered yet");
  });

  it("PLAT-07 reads a typed rate as cents, and refuses what is not an amount", () => {
    expect(centsFrom("96.20")).toBe(9620);
    expect(centsFrom("$96.2")).toBe(9620);
    expect(centsFrom("1,250")).toBe(125000);
    expect(centsFrom("abc")).toBeNull();
    expect(centsFrom("9.999")).toBeNull();
    expect(centsFrom("")).toBeNull();
  });

  it("PLAT-07 shows money and calendar dates without shifting a day", () => {
    expect(dollars(9910)).toBe("$99.10");
    expect(staffFormat("en").date("2027-07-01")).toBe("Jul 1, 2027");
  });
});
