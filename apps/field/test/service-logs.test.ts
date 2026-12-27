// The Service logs page's own rules (VISIT-19, D-128, D-148).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addLogHref, editLogHref, openLogHref, serviceLogsHref } from "@/lib/service-logs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("the Service logs page", () => {
  it("VISIT-19 D-148 keeps the view, the service, and the page in the address, and starts on All", () => {
    expect(serviceLogsHref("all")).toBe("/service-logs");
    expect(serviceLogsHref("approved", { service: "crisis", page: 2 })).toBe("/service-logs?view=approved&service=crisis&page=2");
    expect(serviceLogsHref("todo", { page: 1 })).toBe("/service-logs?view=todo");
  });

  it("VISIT-30 D-152 opens a log and the add form at addresses that show over the page they were pressed on", () => {
    expect(openLogHref("a")).toBe("/visits/a/service-log");
    expect(editLogHref("a")).toBe("/visits/a/service-log/edit");
    expect(addLogHref()).toBe("/service-logs/new");
    expect(addLogHref({ client: "c", facility: undefined })).toBe("/service-logs/new?client=c");
    // The slot that draws them, and what empties it on every other move.
    expect(read("app/layout.tsx")).toContain("{panel}");
    expect(read("app/layout.tsx")).toContain("{modal}");
    expect(read("app/@panel/(.)visits/[id]/service-log/page.tsx")).toContain("@/app/visits/[id]/service-log/page");
    expect(read("app/@modal/(.)service-logs/new/page.tsx")).toContain("@/app/service-logs/new/page");
    expect(read("app/@panel/[...rest]/page.tsx")).toContain("return null");
  });

  it("VISIT-30 D-148 offers Add service log on the list, an individual, a Regional Center and a community partner", () => {
    for (const page of ["components/service-logs/service-logs-screen.tsx", "components/individual/person-bar.tsx", "app/regional-centers/[id]/(record)/layout.tsx", "app/community-partners/[id]/(record)/layout.tsx"]) {
      expect(read(page), page).toContain("<AddLogLink");
    }
  });
});
