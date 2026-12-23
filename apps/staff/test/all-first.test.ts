import { describe, expect, it } from "vitest";
import * as contracts from "@tendline/contracts";

describe("list filters (D-139)", () => {
  it("TASK-04 D-139 puts All first in every filter that has it", () => {
    const lists = Object.entries(contracts).flatMap(([name, value]) => (Array.isArray(value) && (value as readonly unknown[]).includes("all") ? [{ name, first: (value as readonly unknown[])[0] }] : []));
    expect(lists.length).toBeGreaterThan(20);
    expect(lists.filter((x) => x.first !== "all").map((x) => x.name)).toEqual([]);
  });
});
