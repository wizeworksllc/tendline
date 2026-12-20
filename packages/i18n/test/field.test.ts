import { describe, expect, it } from "vitest";
import { fieldFormat, fieldWords } from "../src/index.ts";
import { strings } from "./strings.ts";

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
    expect(plain(en.when({ day: "2026-03-02", time: "08:00" }, "2026-03-02"))).toBe("8:00 AM");
    expect(plain(en.when({ day: "2026-03-03", time: "08:00" }, "2026-03-02"))).toBe("tomorrow, 8:00 AM");
    expect(plain(es.when({ day: "2026-03-03", time: "08:00" }, "2026-03-02"))).toBe("mañana, 8:00 a. m.");
    // F13: a list of next visits always names the day, day first, in one pattern.
    expect(plain(en.label(en.dayTime({ day: "2026-03-02", time: "10:30" }, "2026-03-02")))).toBe("Today, 10:30 AM");
    expect(plain(en.label(en.dayTime({ day: "2026-03-03", time: "09:00" }, "2026-03-02")))).toBe("Tomorrow, 9:00 AM");
    expect(plain(en.label(en.dayTime({ day: "2026-03-05", time: "08:45" }, "2026-03-02")))).toBe("Thu, Mar 5, 8:45 AM");
    expect(plain(es.label(es.dayTime({ day: "2026-03-02", time: "10:30" }, "2026-03-02")))).toBe("Hoy, 10:30 a. m.");
    expect(plain(es.label(es.dayTime({ day: "2026-03-03", time: "09:00" }, "2026-03-02")))).toBe("Mañana, 9:00 a. m.");
    expect(es.units(5, "15min")).toBe("5 unidades");
    expect(en.units(1, "visit")).toBe("1 visit");
    expect(en.units(54, "hour")).toBe("54 hours");
    expect(es.units(54, "hour")).toBe("54 horas");
    expect(en.money(174)).toBe("$1.74");
    expect(en.duration(72)).toBe("1 h 12 min");
  });

  it("VISIT-15 PLAT-08 says units left in plain words on the client page, not '1 unit = Hour'", () => {
    const en = fieldWords("en").clients;
    const es = fieldWords("es").clients;
    const fe = fieldFormat("en");
    const fs = fieldFormat("es");
    expect([en.unitsLeft(fe.units(33.5, "hour")), en.until("Tue, Jan 26")].join(" · ")).toBe("33.5 hours left · until Tue, Jan 26");
    expect(en.unitsLeft(fe.units(90, "15min"), fe.units(90 / 4, "hour"))).toBe("90 units left (22.5 hours)");
    expect(es.unitsLeft(fs.units(33.5, "hour"))).toBe("Quedan 33.5 horas");
    expect(es.unitsLeft(fs.units(90, "15min"), fs.units(90 / 4, "hour"))).toBe("Quedan 90 unidades (22.5 horas)");
    expect(fieldWords("en").visit.plan.version(1)).toBe("Version 1");
    expect(fieldWords("es").visit.plan.version(1)).toBe("Versión 1");
  });

  it("VISIT-03 PLAT-08 says the time since check-in as a plain duration, never a clock that reads like minutes and seconds", () => {
    const here = (lang: "en" | "es", minutes: number) => fieldWords(lang).visit.here(fieldFormat(lang).duration(minutes));
    expect(here("en", 0)).toBe("Here 0 min");
    expect(here("en", 3)).toBe("Here 3 min");
    expect(here("en", 65)).toBe("Here 1 h 5 min");
    expect(here("en", 120)).toBe("Here 2 h");
    expect(here("es", 3)).toBe("Lleva 3 min aquí");
    expect(here("es", 65)).toBe("Lleva 1 h 5 min aquí");
    expect(here("en", 65)).not.toMatch(/\d:\d\d/);
  });

  it("VISIT-04 PLAT-08 says a distance in feet under a tenth of a mile, else miles", () => {
    expect(fieldFormat("en").distance(38)).toBe("120 feet");
    expect(fieldFormat("en").distance(643)).toBe("0.4 miles");
    expect(fieldFormat("en").distance(1609)).toBe("1 mile");
    expect(fieldFormat("es").distance(1609)).toBe("1 milla");
    expect(fieldFormat("es").distance(2240)).toBe("1.4 millas");
  });

  it("VISIT-11 never lets a line break split a time from AM or a. m.", () => {
    expect(fieldFormat("es").clock("08:00")).toBe("8:00\u00a0a.\u00a0m.");
    expect(fieldFormat("en").clockRange("11:30", "13:00")).toBe("11:30\u00a0AM–1:00\u00a0PM");
  });
});
