import { describe, expect, it } from "vitest";
import { possessive } from "../src/index.ts";

describe("possessive (BILL-07)", () => {
  it("adds only an apostrophe after a name that ends in s", () => {
    expect(possessive("Kings County Adult Services")).toBe("Kings County Adult Services'");
    expect(possessive("Lucía")).toBe("Lucía's");
    expect(possessive("Alder Court Home")).toBe("Alder Court Home's");
  });
});
