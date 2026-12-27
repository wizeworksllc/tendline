import { describe, expect, it } from "vitest";
import type { CustomerDetail, CustomerSummary, PrivateInvoiceSummary, UnbilledWork } from "@tendline/contracts";
import { rowMatches } from "@tendline/ui/list-rows";
import { customerText } from "../app/billing/private-pay/customer-list";
import { byMoney, customerTodo, setupLines } from "../app/billing/private-pay/customers";

// Made-up customers and invoices: synthetic data only. Today is December 21, 2026.
const summary = (name: string, over: Partial<CustomerSummary> = {}): CustomerSummary => ({
  id: name, name, email: "ap@fixture.example.test", termsDays: 30, contactName: null, city: null, active: true, rates: [], hasRates: true, openCents: 0, overdueCents: 0, dueOn: null, daysLate: 0, unbilled: null, ...over,
});
const work = (over: Partial<UnbilledWork> = {}): UnbilledWork => ({
  customer: { id: "alder", name: "Alder Court Home", active: true }, sessionIds: ["s1"], services: [{ service: "training", sessions: 1, minutes: 90 }], firstDay: "2026-12-16", lastDay: "2026-12-16", amountCents: 35000, unrated: 0, draftId: "d1", ...over,
});
const invoice = (over: Partial<PrivateInvoiceSummary>): PrivateInvoiceSummary => ({
  id: "i1", number: 1005, status: "issued", customer: { id: "alder", name: "Alder Court Home" }, memo: null, issuedOn: "2026-10-01", dueOn: "2026-11-20", amountCents: 42000, paidCents: null, paidOn: null, emailedTo: null, emailedOn: null, owedCents: 42000, overdue: true, daysLate: 31, remindedOn: null, lineCount: 1, ...over,
});
const draft = invoice({ id: "d1", number: null, status: "draft", memo: "December consulting", issuedOn: null, dueOn: null, amountCents: 42125, owedCents: 0, overdue: false, daysLate: 0 });
const detail = (over: Partial<CustomerDetail>): CustomerDetail => ({
  ...summary("Alder Court Home", { id: "alder" }), phone: null, addressLine: null, state: null, zip: null, allRates: [], invoices: [], places: [], usualDaysToPay: null, today: "2026-12-21", ...over,
});
const bill = async () => null;
const read = (lines: ReturnType<typeof customerTodo>) => lines.map((l) => [l.label, l.text, l.act, l.run ? "runs" : l.href]);

describe("Customers (BILL-07, D-110)", () => {
  it("BILL-07 lists what stops a customer from being billed, no rates before no email, one line each", () => {
    const lines = setupLines([summary("Lindsay", { email: null }), summary("Valley", { hasRates: false, email: null }), summary("Alder"), summary("Closed", { active: false, hasRates: false })], "en");
    expect(lines.map((l) => [l.label, l.act, l.href])).toEqual([
      ["Valley", "Add rates", "/billing/private-pay/customers/Valley?open=rate"],
      ["Lindsay", "Add email", "/billing/private-pay/customers/Lindsay/edit"],
    ]);
  });

  it("BILL-07 orders by days late, then owed, then work not billed, then name", () => {
    const rows = [summary("Zinnia"), summary("Birch"), summary("Work", { unbilled: work() }), summary("Owes", { openCents: 100 }), summary("Late", { openCents: 50, daysLate: 3 })];
    expect(rows.sort(byMoney).map((r) => r.name)).toEqual(["Late", "Owes", "Work", "Birch", "Zinnia"]);
  });

  it("BILL-07 finds a customer by name, contact or city", () => {
    const cu = summary("Cedar Grove", { contactName: "Owen Brooks", city: "Clovis" });
    expect(["cedar", " BROOKS", "clov", "", "fresno"].map((q) => rowMatches(customerText(cu), q))).toEqual([true, true, true, true, false]);
  });

  it("BILL-07 VISIT-10 says what to do for one customer: late, finished work, drafts, then a missing email", () => {
    expect(read(customerTodo(detail({ email: null, invoices: [invoice({}), draft], unbilled: work() }), bill, "en"))).toEqual([
      ["Invoice 1005", "Alder Court Home owes $420.00. It is 31 days late.", "Open invoice", "/billing/private-pay/i1"],
      ["Not billed", "1 training session, Dec 16: $350.00.", "Add to draft", "runs"],
      ["Draft invoice", "December consulting, $421.25, is not issued yet.", "Finish draft", "/billing/private-pay/d1"],
      ["Invoice email", "It has no invoice email, so you can't email its invoices.", "Add email", "/billing/private-pay/customers/alder/edit"],
    ]);
  });

  it("BILL-07 VISIT-10 offers no step for work that can't be billed yet, or to a reader who may not bill", () => {
    const step = (over: Partial<CustomerDetail>, may: typeof bill | null = bill) => customerTodo(detail(over), may, "en").find((l) => l.label === "Not billed");
    expect(step({ unbilled: work({ draftId: null }) })).toMatchObject({ act: "Start invoice", run: bill });
    expect(step({ unbilled: work({ unrated: 1 }) })).toMatchObject({ act: "Add rate", href: "/billing/private-pay/customers/alder?open=rate" });
    // With no rates at all, the line above it already adds one.
    expect(step({ unbilled: work({ unrated: 1 }), hasRates: false })?.act).toBeUndefined();
    expect(step({ unbilled: work(), active: false })).toMatchObject({ text: expect.stringContaining("Make this customer active") });
    expect(step({ unbilled: work() }, null)?.act).toBeUndefined();
    expect(customerTodo(detail({ email: null, hasRates: false }), null, "es")).toEqual([]);
  });
});
