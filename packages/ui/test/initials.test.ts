import { describe, expect, it } from "vitest";
import { initials } from "../src/initials.ts";

describe("tenant tile initials", () => {
  it("NAV-13 uses the short name, else the first two words", () => {
    expect(initials("T&K", "T&K Innovators")).toBe("TK");
    expect(initials(null, "Harbor Behavioral (Demo)")).toBe("HB");
    expect(initials("Harbor", "Harbor Behavioral")).toBe("HB");
  });
});

describe("initials on long input", () => {
  it("NAV-13 a name with many open brackets takes no time", () => {
    const start = performance.now();
    expect(initials(null, `Ana ${"(".repeat(50_000)}Ruiz`)).toBe("AR");
    expect(performance.now() - start).toBeLessThan(200);
  });
});
