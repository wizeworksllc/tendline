import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * PLAT-08: `text-<color>-content` is the text colour for ON a filled
 * `bg-<color>`. On a white card it is nearly white, so the text disappears
 * (page review C05: the break-glass count). Use it only with its `bg-<color>`.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");
// Status colours only: primary/neutral content text is often set inside a filled parent (site footer, map pins).
const COLORS = "info|success|warning|error";

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next" || e.name === "test") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (e.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

describe("content text colours sit on their own fill (PLAT-08)", () => {
  it("PLAT-08 every text-<color>-content class string also has bg-<color>", () => {
    const bad: string[] = [];
    for (const f of [...sources(join(repo, "apps")), ...sources(join(repo, "packages"))]) {
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(new RegExp(`["\`'][^"\`'\\n]*\\btext-(${COLORS})-content\\b[^"\`'\\n]*["\`']`, "g"))) {
        if (!new RegExp(`\\bbg-${m[1]}\\b`).test(m[0])) bad.push(`${relative(repo, f)}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
