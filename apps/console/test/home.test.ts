// TEN-06 TEN-07 TEN-10 TEN-11 MKT-07 (D-132): what the console's home, Today, puts in To do.
import { describe, expect, it } from "vitest";
import type { OperatorRequest, PlatformHealth, TenantList, TenantRow, WalkthroughList } from "@tendline/contracts";
import { HOME } from "@/lib/brand";
import { byLastActivity, consoleJobs, inSentence, jobsHref, type JobInput } from "@/lib/home";

const request = (id: string, by: string, state: OperatorRequest["state"] = "waiting"): OperatorRequest => ({
  id,
  tenant: { id: "t1", slug: "riverbend", name: "Riverbend Care" },
  kind: "break_glass",
  reason: "Owner asked for help with a report",
  ticket: null,
  access: "read",
  hours: 4,
  requestedBy: { id: by, name: by === "o1" ? "Ada Admin" : "Sam Support" },
  requestedAt: "2026-12-22T10:00:00Z",
  decidedBy: null,
  decidedAt: null,
  endsAt: null,
  endedAt: null,
  state,
});

const tenant = (id: string, status: TenantRow["status"], lastActivity: string | null, host: string | null = null): TenantRow => ({
  id,
  slug: id,
  name: `Agency ${id}`,
  status,
  placement: "shared",
  host,
  otherHosts: [],
  customDomain: false,
  wentLiveAt: null,
  activeStaff: 3,
  activeClients: 10,
  lastActivity,
});

const healthy: PlatformHealth = { workerFinishedAt: "2026-12-22T11:00:00Z", workerLate: false, lastRestoreTest: { testedOn: "2026-12-01", passed: true, note: "Restored to a scratch server", by: "Ada Admin" }, restoreTestDue: false };
const tenants: TenantList = { items: [tenant("a", "active", "2026-12-21T10:00:00Z"), tenant("b", "onboarding", null, "app.b.tendline.app")], live: 1, settingUp: 1, activeStaff7d: 3 };
const walkthroughs: WalkthroughList = {
  items: [
    { id: "w1", name: "Pat Example", email: "pat@example.test", phone: null, agency: "Sunny Care", message: null, receivedAt: "2026-12-22T09:00:00Z", answered: null },
    { id: "w2", name: "Lee Example", email: "lee@example.test", phone: null, agency: "Oak Care", message: null, receivedAt: "2026-12-20T09:00:00Z", answered: { at: "2026-12-21T09:00:00Z", by: "Ada Admin" } },
  ],
  waiting: 1,
};

const input = (over: Partial<JobInput> = {}): JobInput => ({
  me: { id: "o1", roles: ["platform_admin"] },
  breakGlass: { open: [request("r1", "o2"), request("r2", "o1"), request("r3", "o2", "running")] },
  health: healthy,
  walkthroughs,
  tenants,
  ago: () => "2 hours ago",
  day: (d) => d,
  ...over,
});

describe("the console's Today (D-132)", () => {
  it("TEN-06 an operator lands on Today, the console's home", () => {
    expect(HOME).toBe("/");
  });

  it("TEN-10 MKT-07 TEN-07 To do: another operator's request first, then walkthroughs nobody answered, then agencies setting up", () => {
    const jobs = consoleJobs(input());
    expect(jobs.map((j) => [j.kind, j.href, j.button])).toEqual([
      ["approve", "/break-glass", "Review"],
      ["answer", "/walkthroughs", "Answer"],
      ["setUp", "/tenants/b", "Open"],
    ]);
    expect(jobs[0]!.what).toBe("Support access: Riverbend Care");
    expect(jobs[0]!.why).toBe("Sam Support asked 2 hours ago. Owner asked for help with a report");
    expect(jobs[1]!.what).toBe("Answer Pat Example at Sunny Care");
    expect(jobs[2]!.why).toBe("Not live yet. Staff app at app.b.tendline.app");
  });

  it("TEN-10 a support operator, who cannot decide, gets no request to approve; nor does anyone for their own", () => {
    expect(consoleJobs(input({ me: { id: "o2", roles: ["platform_support"] } })).some((j) => j.kind === "approve")).toBe(false);
    expect(consoleJobs(input({ breakGlass: { open: [request("r2", "o1")] } })).some((j) => j.kind === "approve")).toBe(false);
  });

  it("TEN-11 a late worker and a restore test that is due come right after requests", () => {
    const jobs = consoleJobs(input({ health: { workerFinishedAt: null, workerLate: true, lastRestoreTest: null, restoreTestDue: true } }));
    expect(jobs.slice(1, 3).map((j) => [j.kind, j.what, j.tone])).toEqual([
      ["health", "The worker has not finished a pass yet", "error"],
      ["health", "Log a backup restore test", "warning"],
    ]);
  });

  it("TEN-06 nothing waiting leaves To do empty; See all goes to the list of the first job that did not fit", () => {
    const none = consoleJobs(input({ breakGlass: { open: [] }, walkthroughs: { items: [], waiting: 0 }, tenants: { ...tenants, items: [tenants.items[0]!] } }));
    expect(none).toEqual([]);
    const jobs = consoleJobs(input());
    expect(jobsHref(jobs, 5)).toBeUndefined();
    expect(jobsHref(jobs, 1)).toBe("/walkthroughs");
  });

  it("TEN-06 the Tenants panel shows the agencies used last first, one never used last", () => {
    expect(byLastActivity([tenant("x", "active", null), tenant("y", "active", "2026-12-01T00:00:00Z"), tenant("z", "active", "2026-12-20T00:00:00Z")]).map((t) => t.id)).toEqual(["z", "y", "x"]);
  });
});

describe("a moment inside a sentence (D-132)", () => {
  it("TEN-06 a recent moment is lower case, an older one is a day", () => {
    expect([inSentence("2 hours ago"), inSentence("Just now"), inSentence("Mar 2, 2027")]).toEqual(["2 hours ago", "just now", "on Mar 2, 2027"]);
  });
});
