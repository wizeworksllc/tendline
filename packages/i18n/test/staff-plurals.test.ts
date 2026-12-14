import { describe, expect, it } from "vitest";
import { staffWords } from "../src/index.ts";

describe("staff record credential lines (STAFF-02)", () => {
  it("STAFF-02 says one required credential in the singular, in English and Spanish", () => {
    const en = staffWords("en").visits.member;
    const es = staffWords("es").visits.member;
    expect(en.allCurrent(1)).toBe("The required credential is current.");
    expect(en.allCurrent(3)).toBe("All 3 required credentials are current.");
    expect(en.needAttention(1, 1)).toBe("The required credential needs attention.");
    expect(en.needAttention(1, 3)).toBe("1 of 3 required credentials needs attention.");
    expect(en.needAttention(2, 3)).toBe("2 of 3 required credentials need attention.");
    expect(es.allCurrent(1)).toBe("La credencial requerida está vigente.");
    expect(es.needAttention(1, 3)).toBe("1 de 3 credenciales requeridas necesita atención.");
  });
});
