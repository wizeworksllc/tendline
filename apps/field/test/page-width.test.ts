// PLAT-08, D-151: a signed-in page uses the whole screen. The e2e test every-size
// measures it; this one says so at once, from the source.
import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);

describe("PLAT-08 the width of a consultant app page", () => {
  it("PLAT-08 no page or part of one has a width limit of its own", () => {
    const narrow = ["app", "components"]
      .flatMap((d) => globSync(`${d}/**/*.tsx`, { cwd: root }))
      .filter((f) => /max-w-(?:2xl|3xl|4xl|5xl|6xl|7xl)\b/.test(readFileSync(new URL(f.replaceAll("\\", "/"), root), "utf8")));
    expect(narrow).toEqual([]);
  });
});
