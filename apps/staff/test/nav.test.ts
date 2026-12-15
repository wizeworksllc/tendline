import { describe, expect, it } from "vitest";
import { navFor } from "../lib/nav";

const ids = (...roles: Parameters<typeof navFor>[0]) => navFor(roles).map((e) => e.id);

describe("staff navigation registry", () => {
  it("NAV-02 shows only items the role may open", () => {
    expect(ids("owner")).toEqual(["today", "notices", "library", "approvals", "myTraining", "referrals", "messages", "clients", "visits", "plans", "training", "crisis", "staff", "billing", "reports"]);
    expect(ids("billing")).toEqual(["today", "notices", "library", "myTraining", "clients", "billing"]);
    expect(ids("bcba")).toEqual(["today", "notices", "library", "approvals", "myTraining", "clients", "visits", "plans", "training", "crisis"]);
    expect(ids("crisis")).toEqual(["today", "notices", "library", "myTraining", "clients", "crisis"]);
    expect(ids("consultant")).toEqual(["today", "notices", "library", "myTraining", "clients", "training"]);
  });

  it("NAV-02 a person with two roles sees every place either role may open", () => {
    expect(ids("billing", "crisis")).toEqual(["today", "notices", "library", "myTraining", "clients", "crisis", "billing"]);
  });
});
