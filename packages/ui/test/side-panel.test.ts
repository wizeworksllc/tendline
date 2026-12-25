// D-152: looking at one thing opens a side panel, changing it a modal. Flow 11 opens both in a browser.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const url = (path: string) => new URL(`../../../${path}`, import.meta.url);
const read = (path: string) => readFileSync(url(path), "utf8");

describe("D-152 looking opens a panel, changing opens a modal", () => {
  it.each(["staff", "field"])("VISIT-30 the %s app draws it over the page, and empties it on every other move", (app) => {
    for (const slot of ["panel", "modal"]) {
      expect(read(`apps/${app}/app/layout.tsx`)).toContain(`{${slot}}`);
      for (const file of ["default.tsx", "page.tsx", "[...rest]/page.tsx"]) expect(existsSync(url(`apps/${app}/app/@${slot}/${file}`)), file).toBe(true);
    }
  });

  it("VISIT-30 the panel has no backdrop, and the modal asks before typed words are lost", () => {
    const panel = read("packages/ui/src/components/side-panel/side-panel.tsx");
    expect(panel).not.toMatch(/<Drawer\b|<Dialog\b/);
    const modal = read("packages/ui/src/components/form-modal/form-modal.tsx");
    expect(modal).toContain("disablePointerDismissal");
    expect(modal).toContain("discard");
  });
});
