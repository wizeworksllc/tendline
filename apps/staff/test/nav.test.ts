import { describe, expect, it } from "vitest";
import { navFor } from "../lib/nav";

const ids = (...roles: Parameters<typeof navFor>[0]) => navFor(roles).map((e) => e.id);

describe("staff navigation registry", () => {
  it("NAV-02 TIME-01 PTO-01 MSG-03 shows only items the role may open", () => {
    expect(ids("owner")).toEqual(["today", "notices", "conversations", "library", "tasks", "visits", "clinicalNotes", "myTraining", "referrals", "messages", "clients", "authorizations", "regionalCenters", "services", "communityPartners", "plans", "training", "incidents", "crisis", "staff", "directory", "calendar", "billing", "time", "timeOff", "reports"]);
    expect(ids("billing")).toEqual(["today", "notices", "conversations", "library", "tasks", "myTraining", "clients", "authorizations", "regionalCenters", "services", "communityPartners", "incidents", "directory", "calendar", "billing", "time", "timeOff"]);
    expect(ids("bcba")).toEqual(["today", "notices", "conversations", "library", "tasks", "visits", "clinicalNotes", "myTraining", "clients", "authorizations", "plans", "training", "incidents", "crisis", "directory", "calendar", "time", "timeOff"]);
    expect(ids("crisis")).toEqual(["today", "notices", "conversations", "library", "tasks", "myTraining", "clients", "incidents", "crisis", "directory", "calendar", "time", "timeOff"]);
    expect(ids("consultant")).toEqual(["today", "notices", "conversations", "library", "tasks", "myTraining", "clients", "training", "incidents", "directory", "calendar", "time", "timeOff"]);
  });

  it("NAV-02 a person with two roles sees every place either role may open", () => {
    expect(ids("billing", "crisis")).toEqual(["today", "notices", "conversations", "library", "tasks", "myTraining", "clients", "authorizations", "regionalCenters", "services", "communityPartners", "incidents", "crisis", "directory", "calendar", "billing", "time", "timeOff"]);
  });
});
