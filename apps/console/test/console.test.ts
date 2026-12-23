// D-32: the console's places and how a request reads.
import { describe, expect, it } from "vitest";
import { OPERATOR_REQUEST_KINDS, TENANT_STATUSES, type OperatorRequest } from "@tendline/contracts";
import { NAV } from "@/lib/nav";
import { approveLines, openRequests, openRequestsLine, requestState } from "@/lib/requests";
import { tenantState } from "@/lib/tenant-state";

const request = (kind: OperatorRequest["kind"]): OperatorRequest => ({
  id: "r1",
  tenant: { id: "t1", slug: "riverbend", name: "Riverbend Care" },
  kind,
  reason: "Contract ended on schedule",
  ticket: null,
  access: kind === "break_glass" ? "read" : null,
  hours: kind === "break_glass" ? 4 : null,
  requestedBy: { id: "o1", name: "Ada Admin" },
  requestedAt: "2026-12-10T10:00:00Z",
  decidedBy: null,
  decidedAt: null,
  endsAt: null,
  endedAt: null,
  state: "waiting",
});

describe("console (D-32)", () => {
  it("TEN-06, REL-17, LMS-10 has its eight places, Today first, each once, under its own address", () => {
    expect(NAV.map((e) => e.id)).toEqual(["home", "tenants", "training", "walkthroughs", "usage", "breakGlass", "releases", "auditLog"]);
    expect(new Set(NAV.map((e) => e.href)).size).toBe(NAV.length);
  });

  it("TEN-06 says every tenant state in words", () => {
    for (const s of TENANT_STATUSES) expect(tenantState(s).text).not.toBe("");
    expect(tenantState("suspended").tone).toBe("error");
  });

  it("TEN-10 lists what approving changes and ends with what does not, for every kind", () => {
    for (const kind of OPERATOR_REQUEST_KINDS) {
      const lines = approveLines(request(kind));
      expect(lines.at(-1)?.tone).toBe("none");
      expect(lines.some((l) => l.tone === "main")).toBe(true);
    }
    expect(approveLines(request("break_glass"))[0]?.detail).toContain("4 hours");
    expect(requestState({ state: "running" }).tone).toBe("warning");
  });

  it("TEN-10 counts what is open on Break-glass the same way as the sidebar badge, and says which", () => {
    const at = (state: OperatorRequest["state"], kind: OperatorRequest["kind"] = "break_glass") => ({ ...request(kind), state });
    const open = openRequests({ open: [at("waiting", "suspend"), at("running")] });
    expect(open).toEqual({ waiting: 1, running: 1, total: 2 });
    expect(openRequestsLine(open)).toBe("1 waiting, 1 running");
    expect(openRequestsLine(openRequests({ open: [at("waiting")] }))).toBe("1 waiting for approval");
    expect(openRequestsLine(openRequests({ open: [at("running")] }))).toBe("1 running");
    expect(openRequestsLine(openRequests({ open: [] }))).toBe("No support access");
  });
});
