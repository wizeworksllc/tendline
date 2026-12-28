// PLAT-03 (D-165): an audit entry says what changed on a visit, and who did it.
import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@tendline/contracts";
import { actionText, what, who } from "../app/settings/audit-log/format";

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: "a", at: { day: "2026-12-28", time: "09:00" }, actor: null, source: "staff", action: "update", entity: "visit", entityId: "v",
  client: { id: "c", initials: "D.V." }, name: null, contact: null, detail: {}, ...over,
});

describe("audit log words", () => {
  it("PLAT-03 EXP-02 EXP-03 names the miles or the expense, with the amount before", () => {
    const said = (detail: AuditEntry["detail"], lang: "en" | "es" = "en") => what(entry({ detail }), lang).text;
    expect(said({ miles: { now: 12.4, was: 10 } })).toBe("Visit · D.V. · miles 12.4, was 10");
    expect(said({ miles: { now: 12.4, was: null }, reopened: true })).toBe("Visit · D.V. · miles 12.4 · back to review");
    expect(said({ expense: { did: "added", category: "parking", cents: 1250, wasCents: null }, part: "receipt" })).toBe("Visit · D.V. · Parking $12.50 added");
    expect(said({ expense: { did: "changed", category: "tolls", cents: 800, wasCents: 1250 } })).toBe("Visit · D.V. · Tolls $8.00, was $12.50");
    expect(said({ expense: { did: "removed", category: "tolls", cents: 800, wasCents: null } })).toBe("Visit · D.V. · Tolls $8.00 deleted");
    expect(said({ part: "log" }, "es")).toMatch(/registro de servicio$/);
  });

  it("PLAT-01 PLAT-03 says a sign-in failed, and tells portal people from the system", () => {
    const failed = entry({ action: "sign_in_failed", entity: "session", source: "system", client: null });
    expect([who(failed, "en"), actionText(failed, "en"), what(failed, "en").text]).toEqual(["Not one of our accounts", "Sign-in failed", "Wrong password or code"]);
    const session = (action: AuditEntry["action"], detail: AuditEntry["detail"]) => what(entry({ entity: "session", client: null, action, detail }), "en").text;
    expect([session("sign_out", {}), session("sign_out", { idle: true }), session("update", { twoStep: "off" }), session("update", { fields: ["password"] })]).toEqual([
      "Signed out", "Signed out, not in use", "Two-step sign-in turned off", "New password set",
    ]);
    expect(who(entry({ source: "portal", contact: "M.S." }), "en")).toBe("Portal contact M.S.");
    expect(who(entry({ source: "system" }), "en")).toBe("System");
  });
});
