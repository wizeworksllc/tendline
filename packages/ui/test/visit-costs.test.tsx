// EXP-02 EXP-03 (D-164): the miles and expenses of a service log, the same part in both apps. Made-up people only.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { VisitDetail, VisitTrip } from "@tendline/contracts";
import { milesSource } from "@tendline/i18n";
import { afterChange, costChanges, costsOf, NO_COSTS, type CostExpense } from "../src/components/visit-costs/costs";
import { VisitCosts } from "../src/components/visit-costs/visit-costs";

const trip = (over: Partial<VisitTrip> = {}): VisitTrip => ({ from: "home", fromClient: null, fromFacility: null, roadMiles: 12.7, estimated: false, commuteMiles: 0, calculatedMiles: 12.7, claimedMiles: 12.7, editReason: null, rateMills: 700, amountCents: 889, ...over });
const visit = (over: Partial<VisitDetail> = {}) => ({ id: "v1", trip: trip(), expenses: [{ id: "e1", category: "parking", amountCents: 800, note: null, receipt: { type: "image/jpeg", bytes: 8 } }], costsLock: null, status: "submitted", flags: [], ...over }) as VisitDetail;
const show = (v: VisitDetail, own = true, can = true) => renderToStaticMarkup(<VisitCosts visit={v} lang="en" can={can} own={own} from={null} onChanged={() => {}} />);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("EXP-02 EXP-03 D-164 miles and expenses", () => {
  it("EXP-03 shows each with what it pays, its receipt, a pencil and a bin", () => {
    const html = show(visit());
    expect(text(html)).toContain("12.7 miles · $8.89 From home, by road");
    expect(text(html)).toContain("Parking · $8.00 Receipt");
    for (const name of ["Change: 12.7 miles", "Delete: 12.7 miles", "Change: Parking · $8.00", "Delete: Parking · $8.00"]) expect(html).toContain(`aria-label="${name}"`);
    expect(text(html)).toContain("Add expense");
    expect(text(html)).not.toContain("Add miles");
  });

  it("EXP-02 offers both buttons when there is nothing yet", () => {
    const out = text(show(visit({ trip: null, expenses: [] })));
    expect(out).toContain("None yet. You can add them later too.");
    expect(out).toContain("Add miles");
  });

  it("EXP-02 only reads once billed for the consultant and once paid for everyone, and says why", () => {
    expect(show(visit({ costsLock: "invoiced" }))).not.toContain("<button");
    expect(text(show(visit({ costsLock: "invoiced" })))).toContain("Ask the office to change these");
    expect(show(visit({ costsLock: "invoiced" }), false)).toContain("Add expense");
    expect(show(visit({ costsLock: "paid" }), false)).not.toContain("<button");
    expect(show(visit(), false, false)).not.toContain("<button");
  });

  it("APPR-03 tells the consultant that a change sends an approved log back to review, never the office", () => {
    expect(text(show(visit({ status: "approved" })))).toContain("goes back to review");
    expect(text(show(visit({ status: "approved" }), false))).not.toContain("goes back to review");
  });

  it("EXP-02 says where the miles came from", () => {
    expect(milesSource(null, 5, null, null, "en")).toBe("Typed by hand");
    expect(milesSource(trip({ from: "visit" }), 12.7, null, "Adrian S.", "en")).toBe("From Adrian S., by road");
    expect(milesSource(trip({ commuteMiles: 1 }), 12.7, null, null, "en")).toBe("From home, by road, less 1 mile for the usual commute");
    expect(milesSource(trip(), 15, "The highway was closed", null, "en")).toBe("Worked out: 12.7 miles. Changed: “The highway was closed”");
  });

  it("EXP-03 sends only what changed, and never the same change twice", () => {
    const was = costsOf(visit());
    expect(costChanges(was, was)).toEqual([]);
    const added: CostExpense = { key: "new", id: null, category: "tolls", amountCents: 200, note: null, receipt: false, file: null };
    const now = { miles: null, expenses: [added] };
    const changes = costChanges(was, now);
    expect(changes.map((x) => x.kind)).toEqual(["miles", "delete", "expense"]);
    expect(costChanges(changes.reduce(afterChange, was), now)).toEqual([]);
    expect(costChanges(NO_COSTS, { miles: { typed: 3, reason: null }, expenses: [] })).toEqual([{ kind: "miles", miles: { typed: 3, reason: null } }]);
  });

  it("EXP-01 shows the whole drive to change when the commute came off after", () => {
    expect(costsOf(visit({ trip: trip({ roadMiles: null, calculatedMiles: null, claimedMiles: 25, commuteMiles: 1 }) })).miles).toEqual({ typed: 26, reason: null });
  });
});
