import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * PLAT-08: Silica has no `btn-active` class, so a chosen view or range styled
 * with it looks the same as the others (page review P08). Mark the chosen one
 * with a colour class, `btn-primary`, as Silica's own Join example does.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next" || e.name === "test") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (e.name.endsWith(".tsx") || e.name.endsWith(".ts")) out.push(path);
  }
  return out;
}

describe("chosen buttons are visible (PLAT-08)", () => {
  it("PLAT-08 no app or package uses btn-active, which Silica does not style", () => {
    const found = [...sources(join(repo, "apps")), ...sources(join(repo, "packages"))]
      .filter((f) => /\bbtn-active\b/.test(readFileSync(f, "utf8")))
      .map((f) => relative(repo, f));
    expect(found).toEqual([]);
  });
});
