import { describe, expect, it } from "vitest";
import type { PrivateInvoiceDetail, PrivateInvoiceSummary, PrivatePayOverview } from "@tendline/contracts";
import { historyOf } from "../app/billing/private-pay/history";
import { payTodo, unbilledTotal } from "../app/billing/private-pay/home";

// Made-up customers and invoices: synthetic data only. Today is December 18, 2026.
const invoice = (over: Partial<PrivateInvoiceSummary>): PrivateInvoiceSummary => ({
  id: "i1",
  number: 1002,
  status: "paid",
  customer: { id: "cu1", name: "Harbor House" },
  memo: null,
  issuedOn: "2026-10-19",
  dueOn: "2026-12-03",
  amountCents: 85000,
  paidCents: 70000,
  paidOn: "2026-11-20",
  emailedTo: null,
  emailedOn: null,
  owedCents: 15000,
  overdue: true,
  daysLate: 15,
  remindedOn: null,
  lineCount: 1,
  ...over,
});
const cedar = { id: "cu2", name: "Cedar Grove Day Program" };
const late = invoice({ id: "i2", number: 1004, status: "issued", customer: cedar, amountCents: 42000, paidCents: null, paidOn: null, owedCents: 42000, daysLate: 31, remindedOn: "2026-12-10" });
const draft = invoice({ id: "d1", number: null, status: "draft", customer: { id: "cu3", name: "Alder Court Home" }, amountCents: 42125, paidCents: null, owedCents: 0, overdue: false, daysLate: 0 });
const fresh = invoice({ id: "i3", number: 1005, overdue: false, daysLate: 0 });
const pay: Pick<PrivatePayOverview, "customers" | "unbilled"> = {
  customers: [{ id: "cu1", name: "Harbor House", email: null, termsDays: 45 }, { ...cedar, email: "ap@cedar.example.test", termsDays: 15 }],
  unbilled: [
    { customer: { id: "cu1", name: "Harbor House", active: true }, sessionIds: ["a", "b"], services: [], firstDay: "2026-12-04", lastDay: "2026-12-11", amountCents: 52500, unrated: 0, draftId: null },
    { customer: { ...cedar, active: true }, sessionIds: ["c", "d"], services: [], firstDay: "2026-12-04", lastDay: "2026-12-11", amountCents: 56500, unrated: 0, draftId: null },
  ],
};

describe("Private pay home (BILL-07, D-109)", () => {
  it("BILL-07 lists the most overdue first, then unbilled sessions, then drafts, each with its one link", () => {
    const lines = payTodo(pay, [fresh, draft, invoice({}), late], { bill: true }, "en");
    expect(lines.map((l) => [l.label, l.text, l.act, l.href])).toEqual([
      ["Invoice 1004", "Cedar Grove Day Program owes $420.00. It is 31 days late. Reminded on Dec 10.", "Send reminder", "/billing/private-pay/i2?remind=1"],
      // No email to send a reminder to: the invoice opens instead.
      ["Invoice 1002", "Harbor House still owes $150.00. It is 15 days late.", "Open invoice", "/billing/private-pay/i1"],
      ["Not billed", "4 finished sessions are on no invoice: $1,090.00.", "See them", "#not-billed"],
      ["Draft invoice", "Alder Court Home, $421.25, is not issued yet.", "Finish draft", "/billing/private-pay/d1"],
    ]);
    expect(unbilledTotal(pay)).toEqual({ sessions: 4, cents: 109000 });
  });

  it("BILL-07 offers no reminder to a reader who can't bill, and no line when nothing waits", () => {
    expect(payTodo(pay, [late], { bill: false }, "es")[0]).toMatchObject({ act: "Abrir factura", href: "/billing/private-pay/i2" });
    expect(payTodo({ customers: [], unbilled: [] }, [fresh], { bill: true }, "en")).toEqual([]);
  });

  it("BILL-07 tells an invoice's history oldest first", () => {
    const d = {
      ...invoice({}),
      issuedBy: "Marcus Bell",
      emails: [
        { id: "e1", kind: "invoice", to: "ap@harbor.example.test", on: "2026-10-19", by: null },
        { id: "e2", kind: "reminder", to: "ap@harbor.example.test", on: "2026-12-10", by: null },
      ],
      payments: [{ id: "p1", amountCents: 70000, paidOn: "2026-11-20", note: "Check 2291", recordedBy: null }],
      voidedOn: null,
    } as PrivateInvoiceDetail;
    expect(historyOf(d, "en").map((e) => e.title)).toEqual(["Issued", "Invoice emailed", "Payment of $700.00", "Overdue", "Reminder emailed"]);
  });
});
