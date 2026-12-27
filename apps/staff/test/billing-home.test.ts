import { describe, expect, it } from "vitest";
import type { BillingCenterMonth, BillingHome, HeldLine, PayPeriodSummary, PayrollOverview, PrivateInvoiceSummary, PrivatePayOverview } from "@tendline/contracts";
import { paidShort, todoLines, waitingText } from "../app/billing/home";

// Made-up centers, invoices and people: synthetic data only. Today is December 18, 2026.
const center = (id: string, shortName: string, layoutChecked = true) => ({ id, name: `${shortName} Regional Center (fictional)`, shortName, layoutChecked });
const month = (c: ReturnType<typeof center>, lines: number, amountCents: number): BillingCenterMonth => ({ center: c, state: "ready", lines, held: 0, units: lines * 4, amountCents, invoice: null });
const held = (day: string): HeldLine => ({
  visitId: `v-${day}`,
  client: { id: "c1", firstName: "Hana", lastName: "Testa" },
  center: { id: "brc", shortName: "BRC", name: "Bayside" },
  authorization: { id: "a1", number: "55500001", startDate: "2026-01-01", endDate: "2026-12-31" },
  day,
  units: 2,
  reason: "not_approved",
  visitStatus: "submitted",
});
const home = (over: Partial<BillingHome> = {}): BillingHome => ({
  today: "2026-12-18",
  to: "2026-12",
  months: [],
  toEnter: [
    { ...month(center("erc", "ERC"), 1, 116400), month: "2026-11" },
    { ...month(center("frc", "FRC", false), 1, 22480), month: "2026-11" },
  ],
  held: [held("2026-11-26"), held("2026-12-03")],
  waiting: [{ center: { id: "brc", name: "Bayside", shortName: "BRC" }, month: "2026-11", enteredOn: "2026-12-04", amountCents: 1939500 }],
  ...over,
});
const invoice = (over: Partial<PrivateInvoiceSummary>): PrivateInvoiceSummary => ({
  id: "i1",
  number: 1004,
  status: "issued",
  customer: { id: "cu1", name: "Cedar Grove Day Program" },
  memo: null,
  issuedOn: "2026-11-02",
  dueOn: "2026-11-17",
  amountCents: 42000,
  paidCents: null,
  paidOn: null,
  emailedTo: null,
  emailedOn: null,
  owedCents: 42000,
  overdue: true,
  daysLate: 31,
  remindedOn: null,
  lineCount: 1,
  ...over,
});
const pay = { invoices: [invoice({}), invoice({ id: "d1", number: null, status: "draft", customer: { id: "cu2", name: "Alder Court Home" }, amountCents: 42125, owedCents: 0, overdue: false, dueOn: null })] } as PrivatePayOverview;
const period = (over: Partial<PayPeriodSummary>): PayPeriodSummary =>
  ({ id: "p1", startsOn: "2026-12-01", endsOn: "2026-12-14", status: "open", exportedOn: null, exportedBy: null, staff: 12, visits: 80, sessions: 0, hours: 286.5, miles: 0, mileageCents: 0, unratedMiles: 0, expensesCents: 0, ...over }) as PayPeriodSummary;
const payroll = { periods: [period({}), period({ id: "p2", startsOn: "2026-12-15", endsOn: "2026-12-28" })], today: "2026-12-18" } as PayrollOverview;

describe("Billing home (BILL-05, BILL-06, D-107)", () => {
  it("BILL-05 lists the jobs in the order they come due, each with its one link", () => {
    const lines = todoLines(home(), pay, payroll, { settings: true }, "en");
    expect(lines.map((l) => [l.label, l.act, l.href])).toEqual([
      ["ERC November", "Open worksheet", "/billing/erc?month=2026-11"],
      ["FRC November", "Check layout", "/regional-centers/frc?open=layout"],
      ["Held visits", "See them", "/billing?held=all#held"],
      ["Invoice 1004", "Open invoice", "/billing/private-pay/i1"],
      ["Payroll", "Review and export", "/billing/payroll/p1"],
      ["Draft invoice", "Finish draft", "/billing/private-pay/d1"],
    ]);
    expect(lines[0]!.text).toBe("Ready to enter in DDS eBilling: 1 line, $1,164.00.");
    expect(lines[1]!.text).toBe("Nobody has checked its invoice layout. Check it before you enter $224.80.");
    expect(lines[2]!.text).toBe("2 visits stay off the worksheets until they are fixed. 1 is from last month.");
    expect(lines[3]!.text).toBe("Cedar Grove Day Program is $420.00 overdue since Nov 17.");
  });

  it("BILL-05 sends Billing to the worksheet, not to settings, and leaves payroll out for a reader who may not export it", () => {
    const lines = todoLines(home(), pay, null, { settings: false }, "en");
    expect(lines.find((l) => l.label === "FRC November")?.href).toBe("/billing/frc?month=2026-11");
    expect(lines.some((l) => l.label === "Payroll")).toBe(false);
  });

  it("BILL-05 has nothing to do when every month is entered and nothing is held or owed", () => {
    expect(todoLines(home({ toEnter: [], held: [] }), { ...pay, invoices: [] }, null, { settings: true }, "en")).toEqual([]);
  });

  it("BILL-06 names one month waiting to be paid, counts more, and says when none waits", () => {
    expect(waitingText(home(), "en")).toEqual({ cents: 1939500, text: "BRC November, entered Dec 4" });
    const two = home({ waiting: [...home().waiting, { center: { id: "erc", name: "Eastside", shortName: "ERC" }, month: "2026-10", enteredOn: "2026-11-06", amountCents: 116400 }] });
    expect(waitingText(two, "en")).toEqual({ cents: 2055900, text: "2 months entered, not paid" });
    expect(waitingText(home({ waiting: [] }), "es").text).toBe("Cada mes registrado está pagado");
  });

  it("BILL-06 BILL-07 D-159 finds what was paid short: a center's month and a private-pay invoice, not one paid in full", () => {
    const paid = (id: string, paidCents: number | null) => ({ ...month(center("brc", "BRC"), 1, 100000), invoice: { id, amountCents: 100000, paidCents } }) as BillingCenterMonth;
    const months = [{ month: "2026-11", monthOver: true, centers: [paid("a", 90000)] }, { month: "2026-10", monthOver: true, centers: [paid("b", 100000)] }, { month: "2026-09", monthOver: true, centers: [paid("c", null)] }];
    const invoices = [invoice({ paidCents: 12000, owedCents: 30000 }), invoice({ id: "i2" })];
    expect(paidShort(home({ months }), { invoices }, "en")).toEqual([
      { id: "a:10000", title: "BRC November", text: "$100.00 of $1,000.00 is still owed.", href: "/billing/brc?month=2026-11" },
      { id: "i1:30000", title: "Invoice 1004, Cedar Grove Day Program", text: "$300.00 of $420.00 is still owed.", href: "/billing/private-pay/i1" },
    ]);
  });
});
