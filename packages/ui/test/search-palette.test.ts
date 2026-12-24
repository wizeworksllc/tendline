import { describe, expect, it } from "vitest";
import { paletteFilter } from "../src/components/search-palette/search-palette";

const add = { id: "a", label: "Add service", group: "Do", description: "What a Regional Center pays you for", keywords: ["create new service code rate"] };

describe("the search palette's matching (PLAT-05, D-147)", () => {
  it("PLAT-05 D-147 finds an action by other words for it, in any order", () => {
    for (const q of ["create service", "service create", "NEW service", "add serv"]) expect(paletteFilter(add, q), q).toBe(true);
    expect(paletteFilter(add, "create visit")).toBe(false);
  });

  it("PLAT-05 still finds a person by name in either order, and ignores accents", () => {
    const person = { id: "p", label: "José Álvarez", group: "Individuals", keywords: ["7000001"] };
    for (const q of ["jose alvarez", "alvarez jose", "7000001"]) expect(paletteFilter(person, q), q).toBe(true);
  });
});
