// D-148: a service log is never a page of its own. Flow 11 opens the panel in a browser.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const url = (path: string) => new URL(`../../../${path}`, import.meta.url);
const read = (path: string) => readFileSync(url(path), "utf8");

describe("D-148 one service log in the side panel", () => {
  it.each(["staff", "field"])("VISIT-30 the %s app draws it over the page, and empties it on every other move", (app) => {
    expect(read(`apps/${app}/app/layout.tsx`)).toContain("{panel}");
    for (const file of ["default.tsx", "page.tsx", "[...rest]/page.tsx"]) expect(existsSync(url(`apps/${app}/app/@panel/${file}`)), file).toBe(true);
  });

  it.each(["apps/staff/app/approvals/[id]", "apps/staff/app/approvals/new", "apps/field/app/visits/[id]/service-log", "apps/field/app/service-logs/new"])("VISIT-30 %s has no page of its own: its address opens it over the list", (dir) => {
    expect(read(`${dir}/page.tsx`)).toContain("redirect(");
  });

  it("VISIT-30 every way to close asks first when something was typed", () => {
    const panel = read("packages/ui/src/components/side-panel/side-panel.tsx");
    expect(panel).toContain("onOpenChange={(open: boolean) => !open && panel.leave()}");
    expect(panel).toContain("onClick={panel.leave}");
    expect(panel).toContain("if (!typed.current) return onClose();");
  });
});
