// PLAT-08, D-150: the line under a page's title and the page's buttons are one
// shared part, so every page's top matches the office's. Read from the source.
import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);
const files = ["app", "components"].flatMap((d) => globSync(`${d}/**/*.tsx`, { cwd: root })).filter((f) => !f.endsWith("app-bar.tsx"));

describe("PLAT-08 the top of a consultant app page", () => {
  it("PLAT-08 no page starts with a line or a row of its own", () => {
    const own = files.filter((f) => /<main [^\n]*PAGE[^\n]*>\s*(?:\{\w+ && )?(?:<p |<div className="flex[^"]*justify-between[^"]*">\s*<p )/.test(readFileSync(new URL(f.replaceAll("\\", "/"), root), "utf8")));
    expect(own).toEqual([]);
  });

  it("PLAT-08 from 1024 px the line closes the gap under the bar", () => {
    const bar = readFileSync(new URL("components/app-bar.tsx", root), "utf8");
    expect(bar).toContain("lg:-mt-5");
  });
});
