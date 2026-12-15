// TEN-10 (page review C09): the Break-glass ask form's agency, and what counts as open.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { OperatorRequest } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { ChoiceField, TextAreaField } from "@/components/form-dialog";
import { missingAgency, openRequests, requestState, shortReason } from "@/lib/requests";

const w = consoleWords.breakGlass;
const agencies = { "a-1": "Riverbend Care", "a-2": "Valley Path Behavioral" };

const field = (over: Partial<Parameters<typeof ChoiceField>[0]> = {}) =>
  renderToStaticMarkup(<ChoiceField label={w.agency} name="tenantId" options={agencies} defaultValue="" placeholder={w.chooseAgency} {...over} />);

const request = (state: OperatorRequest["state"]): OperatorRequest => ({
  id: `r-${state}`,
  tenant: { id: "a-1", slug: "riverbend", name: "Riverbend Care" },
  kind: "break_glass",
  reason: "Billing export fails for March",
  ticket: null,
  access: "write",
  hours: 1,
  requestedBy: { id: "o1", name: "Pat Support" },
  requestedAt: "2026-12-10T10:00:00Z",
  decidedBy: null,
  decidedAt: null,
  endsAt: null,
  endedAt: null,
  state,
});

describe("Break-glass ask form (TEN-10)", () => {
  it("TEN-10 the agency is labelled Agency and starts on Choose an agency, not the first agency", () => {
    const html = field();
    expect(html).toContain(">Agency</label>");
    expect(html).toMatch(/<option value="" disabled="" selected="">Choose an agency<\/option>/);
    expect(html).not.toMatch(/<option value="a-1" selected/);
    expect(html).not.toContain("aria-invalid");
  });

  it("TEN-10 opened from an agency's page, that agency is already chosen", () => {
    expect(field({ defaultValue: "a-2" })).toMatch(/<option value="a-2" selected="">Valley Path Behavioral<\/option>/);
  });

  it("TEN-10 sent with no agency, the select says so under it and is marked invalid", () => {
    expect(missingAgency("")).toBe(w.agencyMissing);
    expect(missingAgency("a-1")).toBeNull();
    const html = field({ error: missingAgency("") });
    expect(html).toContain('aria-invalid="true"');
    const errorId = /<p id="([^"]+)" class="field-error">Choose the agency you need access to\.<\/p>/.exec(html)?.[1];
    expect(errorId).toBeTruthy();
    expect(html).toContain(`aria-describedby="${errorId}"`);
  });

  it("TEN-10 PLAT-08 a short reason shows the page's own error under Why, not the browser's bubble", () => {
    expect(shortReason("too short", 10)).toBe("Say why in at least 10 characters.");
    expect(shortReason("   padded   ", 10)).not.toBeNull();
    expect(shortReason("long enough reason", 10)).toBeNull();
    const html = renderToStaticMarkup(<TextAreaField label="Why" name="reason" error={shortReason("", 10)} />);
    expect(html).toContain("Say why in at least 10 characters.");
    expect(html).toContain('aria-invalid="true"');
    // A status panel wraps the box, so clearing the error rebuilt it and lost the words typed (seen on dev).
    expect(html).toContain("<textarea");
    expect(html).not.toContain("field-status");
  });

  it("TEN-10 withdrawn and expired requests are not open: the sidebar badge and the Tenants count leave them out", () => {
    const open = openRequests({ open: ["waiting", "running", "withdrawn", "expired", "declined", "ended"].map((s) => request(s as OperatorRequest["state"])) });
    expect(open).toEqual({ waiting: 1, running: 1, total: 2 });
    expect(requestState(request("withdrawn"))).toEqual({ text: "Withdrawn", tone: "muted" });
    expect(requestState(request("expired"))).toEqual({ text: "Expired", tone: "muted" });
  });
});
