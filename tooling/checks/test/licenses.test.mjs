import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { allowed, packages, problems } from "../src/licenses.mjs";

const pkg = (name, license, native = false) => ({ name, version: "1.0.0", license, homepage: "", native });

describe("MSA 5.4 the third-party licence list", () => {
  it("allows permissive and file-level licences, and refuses GPL, AGPL and unknown ones", () => {
    for (const l of ["MIT", "Apache-2.0", "(MIT OR Apache-2.0)", "(MIT AND Zlib)", "MPL-2.0", "Apache-2.0 AND LGPL-3.0-or-later", "OFL-1.1"]) expect(allowed(l), l).toBe(true);
    for (const l of ["GPL-2.0", "AGPL-3.0-only", "SSPL-1.0", "Unknown", "(MIT AND GPL-3.0)"]) expect(allowed(l), l).toBe(false);
    // One allowed choice in an OR is enough.
    expect(allowed("(GPL-2.0 OR MIT)")).toBe(true);
  });

  it("fails a package that is not on the list, and says how to fix it", () => {
    const found = problems([pkg("hono", "MIT")], "| next | 16.0.0 | MIT | |");
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("licenses.mjs --write");
  });

  it("fails a package whose licence is not allowed, even a native build", () => {
    expect(problems([pkg("some-gpl-thing", "GPL-3.0")], "| some-gpl-thing |")[0]).toContain("not allowed");
    expect(problems([pkg("thing-linux-x64", "AGPL-3.0-only", true)], "")[0]).toContain("not allowed");
  });

  it("does not ask for native builds by name, as their names change per operating system", () => {
    expect(problems([pkg("@img/sharp-linuxmusl-x64", "Apache-2.0", true)], "")).toEqual([]);
  });
});

describe("MSA 5.4 the list holds what the apps load, not test tools", () => {
  it("leaves out Vitest and Playwright, which Better Auth and Next.js name only as optional peers", () => {
    const names = packages(fileURLToPath(new URL("../../..", import.meta.url))).map((p) => p.name);
    expect(names).toContain("better-auth");
    for (const tool of ["vitest", "@playwright/test", "playwright", "vite"]) expect(names, tool).not.toContain(tool);
  });
});
