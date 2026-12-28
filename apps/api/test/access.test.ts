// PLAT-01: which role may make which request. No database: the table alone.
import { describe, expect, it } from "vitest";
import type { StaffRole } from "@tendline/contracts";
import { refusal } from "../src/access.ts";

const allowed = (method: string, path: string, ...roles: StaffRole[]) => refusal(method, path, roles) === null;

describe("route access (PLAT-01)", () => {
  it("PLAT-01 refuses a route the table does not list", () => {
    expect(refusal("GET", "/not-a-route", ["owner"])).toMatch(/not open/);
  });

  it("PLAT-01 TEN-03 keeps the sign-in page's branding to the roles that change settings", () => {
    expect(allowed("PATCH", "/settings/branding/sign-in", "owner")).toBe(true);
    for (const role of ["billing", "bcba", "consultant", "crisis"] as const) expect(allowed("PATCH", "/settings/branding/sign-in", role)).toBe(false);
  });

  it("PLAT-01 lets every staff member reach their own things", () => {
    for (const role of ["owner", "operations", "billing", "bcba", "consultant", "crisis"] as const) {
      expect(allowed("GET", "/me", role)).toBe(true);
      expect(allowed("GET", "/me/nav-counts", role)).toBe(true);
      expect(allowed("POST", "/sync/batch", role)).toBe(true);
      expect(allowed("GET", "/settings/regional-centers", role)).toBe(true);
    }
  });

  it("PLAT-01 keeps billing worksheets to billing, operations and the owner, who all change them (D-57)", () => {
    expect(allowed("GET", "/billing", "billing")).toBe(true);
    expect(allowed("POST", "/billing/x/2026-11/enter", "operations")).toBe(true);
    expect(allowed("GET", "/billing", "owner")).toBe(true);
    expect(allowed("POST", "/billing/x/2026-11/enter", "owner")).toBe(true);
    // D-58: Billing runs payroll too.
    expect(allowed("POST", "/payroll/x/export", "billing")).toBe(true);
    expect(allowed("POST", "/payroll/x/export", "consultant")).toBe(false);
    expect(allowed("GET", "/billing", "consultant")).toBe(false);
    expect(allowed("GET", "/billing", "bcba")).toBe(false);
  });

  it("PLAT-01 PLAT-07 opens the office's Regional Centers to those who read settings, and changes a service only for those who change them", () => {
    for (const role of ["owner", "operations", "billing"] as const) expect(allowed("GET", "/centers/x", role)).toBe(true);
    for (const role of ["bcba", "consultant", "crisis"] as const) expect(allowed("GET", "/centers", role)).toBe(false);
    expect(allowed("PATCH", "/settings/vendor-services/x", "operations")).toBe(true);
    expect(allowed("PATCH", "/settings/vendor-services/x", "billing")).toBe(false);
    // D-147: the Services page. The readers of Regional Centers.
    for (const role of ["owner", "operations", "billing"] as const) expect(allowed("GET", "/settings/vendor-services", role)).toBe(true);
    for (const role of ["bcba", "consultant", "crisis"] as const) expect(allowed("GET", "/settings/vendor-services", role)).toBe(false);
  });

  it("PLAT-01 CLIENT-01 keeps opening a client record to intake, while a BCBA still edits their own", () => {
    expect(allowed("POST", "/clients", "operations")).toBe(true);
    expect(allowed("POST", "/clients", "owner")).toBe(true);
    expect(allowed("POST", "/clients", "bcba")).toBe(false);
    expect(allowed("POST", "/clients/search", "bcba")).toBe(true);
    expect(allowed("PATCH", "/clients/x", "bcba")).toBe(true);
    expect(allowed("PATCH", "/clients/x", "consultant")).toBe(false);
  });

  it("PLAT-01 lets only consultants and BCBAs check in, and only reviewers approve", () => {
    expect(allowed("POST", "/visits/x/check-in", "consultant")).toBe(true);
    expect(allowed("POST", "/visits/x/check-in", "operations")).toBe(false);
    expect(allowed("POST", "/visits/x/approve", "bcba")).toBe(true);
    expect(allowed("POST", "/visits/x/approve", "owner")).toBe(true);
    expect(allowed("POST", "/visits/x/approve", "consultant")).toBe(false);
    // D-146: Operations reads the service logs and adds one; approving stays with the reviewers.
    expect(allowed("GET", "/approvals", "operations")).toBe(true);
    expect(allowed("POST", "/visits/x/submit", "operations")).toBe(true);
    expect(allowed("POST", "/visits/x/approve", "operations")).toBe(false);
    expect(allowed("PUT", "/settings/service-log-templates/fbs", "consultant")).toBe(false);
  });

  it("PLAT-01 D-128 keeps notes from billing, and from crisis staff writing them; only the visit's people submit it", () => {
    expect(allowed("PUT", "/visits/x/note", "consultant")).toBe(true);
    expect(allowed("PUT", "/visits/x/note", "billing")).toBe(false);
    expect(allowed("GET", "/visits/x/note", "billing")).toBe(false);
    expect(allowed("PUT", "/visits/x/note", "crisis")).toBe(false);
    expect(allowed("POST", "/visits/x/note/submit", "consultant")).toBe(true);
    expect(allowed("POST", "/visits/x/submit", "consultant")).toBe(true);
    expect(allowed("POST", "/visits/x/submit", "billing")).toBe(false);
    expect(allowed("GET", "/visits/x/submit/impact", "operations")).toBe(true);
  });

  it("PLAT-01 lets only the owner and operations manage users, settings and the audit log", () => {
    expect(allowed("POST", "/staff/x/invite", "operations")).toBe(true);
    expect(allowed("POST", "/staff/x/invite", "bcba")).toBe(false);
    expect(allowed("PATCH", "/settings/general", "owner")).toBe(true);
    expect(allowed("PATCH", "/settings/general", "billing")).toBe(false);
    expect(allowed("GET", "/settings/general", "billing")).toBe(true);
    // WEB-07: the website footer's details are settings too.
    expect(allowed("PATCH", "/settings/website", "owner")).toBe(true);
    expect(allowed("PATCH", "/settings/website", "billing")).toBe(false);
    // Those who change settings read them too: every settings page opens for them.
    for (const role of ["owner", "operations"] as const) for (const page of ["general", "verification", "mileage", "facilities"]) expect(allowed("GET", `/settings/${page}`, role)).toBe(true);
    expect(allowed("GET", "/settings/verification", "consultant")).toBe(false);
    expect(allowed("GET", "/settings/audit", "operations")).toBe(true);
    expect(allowed("GET", "/settings/audit", "billing")).toBe(false);
  });

  it("PLAT-01 adds up the rights of a person with two roles", () => {
    expect(allowed("GET", "/billing", "consultant")).toBe(false);
    expect(allowed("GET", "/billing", "consultant", "billing")).toBe(true);
  });

  it("PLAT-01 lets crisis staff log a call but not change the roster", () => {
    expect(allowed("POST", "/crisis-calls", "crisis")).toBe(true);
    expect(allowed("PUT", "/on-call", "crisis")).toBe(false);
    expect(allowed("PUT", "/on-call", "operations")).toBe(true);
  });
});
