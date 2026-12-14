import { describe, expect, it } from "vitest";
import { tokenFrom } from "../lib/card";
import { fieldFormat } from "@tendline/i18n";

const TOKEN = "ABCDEFGHIJKLMNOPQRSTUVWX23";

describe("VISIT-02 card codes", () => {
  it("reads the token from the card's link, or a bare token", () => {
    expect(tokenFrom(`https://cards.tk.example/c/${TOKEN}`)).toBe(TOKEN);
    expect(tokenFrom(`https://cards.tk.example/c/${TOKEN}?x=1`)).toBe(TOKEN);
    expect(tokenFrom(` ${TOKEN} `)).toBe(TOKEN);
  });

  it("refuses anything else", () => {
    expect(tokenFrom("https://example.com/menu")).toBeNull();
    expect(tokenFrom(`https://cards.tk.example/c/${TOKEN}EXTRA`)).toBeNull();
    expect(tokenFrom("hello")).toBeNull();
  });
});

const { duration, elapsed, units } = fieldFormat("en");

describe("visit times", () => {
  it("writes lengths and units the way the phone shows them", () => {
    expect(duration(42)).toBe("42 min");
    expect(duration(72)).toBe("1 h 12 min");
    expect(duration(120)).toBe("2 h");
    expect(elapsed(42)).toBe("0:42");
    expect(elapsed(65)).toBe("1:05");
    expect(units(5, "15min")).toBe("5 units");
    expect(units(1.25, "hour")).toBe("1.25 hours");
    expect(units(1, "hour")).toBe("1 hour");
  });
});
