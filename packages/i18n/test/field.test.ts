import { describe, expect, it } from "vitest";
import { fieldFormat, fieldWords } from "../src/index.ts";

/** Every string in a words object, with its path, calling each function with sample arguments. */
function strings(o: unknown, path = ""): [string, string][] {
  if (typeof o === "string") return [[path, o]];
  if (typeof o === "function") {
    // Sample arguments: text and numbers, else lists of text, as the words take.
    for (const sample of [(i: number) => (i % 2 ? 2 : "x"), (i: number) => (i % 2 ? 2 : ["x", "y"]), () => ["x", "y"]]) {
      try {
        return strings((o as (...a: unknown[]) => unknown)(...Array.from({ length: Math.max(1, o.length) }, (_, i) => sample(i))), path);
      } catch (e) {
        // A word that takes a list throws a TypeError when given text: try the next sample.
        if (!(e instanceof TypeError)) throw e;
      }
    }
    return [[path, "(function)"]];
  }
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}

describe("consultant app words (VISIT-11)", () => {
  it("VISIT-11 has every word in English and Spanish, none blank", () => {
    const en = strings(fieldWords("en"));
    const es = strings(fieldWords("es"));
    expect(es.map(([p]) => p)).toEqual(en.map(([p]) => p));
    expect(en.filter(([, s]) => !s.trim())).toEqual([]);
    expect(es.filter(([, s]) => !s.trim())).toEqual([]);
  });

  it("VISIT-11 translates the screens: at most a few words read the same in both languages", () => {
    const en = new Map(strings(fieldWords("en")));
    const same = strings(fieldWords("es")).filter(([p, s]) => en.get(p) === s && /[a-z]{4,}/i.test(s));
    expect(same.length).toBeLessThan(en.size * 0.05);
  });

  it("VISIT-11 shows times, days and units the way each language writes them", () => {
    const en = fieldFormat("en");
    const es = fieldFormat("es");
    // Times carry a no-break space before AM and inside "a. m."; compare them with plain spaces.
    const plain = (text: string) => text.replace(/\u00a0/g, " ");
    expect(plain(en.clock("08:05"))).toBe("8:05 AM");
    expect(plain(es.clock("08:05"))).toBe("8:05 a. m.");
    expect(plain(en.clockRange("11:30", "13:00"))).toBe("11:30 AM–1:00 PM");
    expect(plain(en.clockRange("09:00", "10:30"))).toBe("9:00–10:30 AM");
    expect(plain(es.clockRange("14:00", "15:30"))).toBe("2:00–3:30 p. m.");
    expect(plain(en.saved({ day: "2026-03-02", time: "08:47" }, "2026-03-02"))).toBe("Saved 8:47 AM");
    expect(en.saved({ day: "2026-03-01", time: "08:47" }, "2026-03-02")).toBe("Saved Sun, Mar 1");
    expect(es.longDay("2026-03-02")).toBe("lunes, 2 de marzo");
    expect(plain(en.when({ day: "2026-03-03", time: "08:00" }, "2026-03-02"))).toBe("8:00 AM tomorrow");
    expect(plain(es.when({ day: "2026-03-03", time: "08:00" }, "2026-03-02"))).toBe("mañana, 8:00 a. m.");
    expect(es.units(5, "15min")).toBe("5 unidades");
    expect(en.units(1, "visit")).toBe("1 visit");
    expect(en.money(174)).toBe("$1.74");
    expect(en.duration(72)).toBe("1 h 12 min");
  });

  it("VISIT-11 never lets a line break split a time from AM or a. m.", () => {
    expect(fieldFormat("es").clock("08:00")).toBe("8:00\u00a0a.\u00a0m.");
    expect(fieldFormat("en").clockRange("11:30", "13:00")).toBe("11:30\u00a0AM–1:00\u00a0PM");
  });
});
