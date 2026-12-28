// PLAT-01: the sign-in and two-step pages are drawn before anyone is let in.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

describe("PLAT-01 the pages before sign-in is finished", () => {
  it("PLAT-01 the root layout asks who is signed in only off those pages, or two-step setup sends itself to itself", () => {
    expect(layout).toContain("const user = bare ? null : await currentUser();");
    // rights() asks for the signed-in person too, so every call waits for one.
    const calls = layout.match(/[^\n]*\brights\(\)[^\n]*/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call).toContain("user ? rights() : null");
  });
});
