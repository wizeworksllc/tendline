import { describe, expect, it } from "vitest";
import { crisisFrameWords } from "../src/index.ts";
import { strings } from "./strings.ts";

// The crisis band is shared by the staff and consultant apps, both in English and Spanish.
describe("crisis frame words (CRISIS-02, CRISIS-03)", () => {
  it("CRISIS-02 has every word in English and Spanish, none blank", () => {
    const en = strings(crisisFrameWords("en"));
    const es = strings(crisisFrameWords("es"));
    expect(es.map(([p]) => p)).toEqual(en.map(([p]) => p));
    expect([...en, ...es].filter(([, s]) => !s.trim())).toEqual([]);
  });

  it("CRISIS-02 is translated: no sentence reads the same in both languages", () => {
    const en = new Map(strings(crisisFrameWords("en")));
    expect(strings(crisisFrameWords("es")).filter(([p, s]) => en.get(p) === s && /[a-z]{4,}/i.test(s))).toEqual([]);
  });

  it("CRISIS-02 says where the typing is kept, honestly, for each way of keeping it", () => {
    const w = crisisFrameWords("en");
    expect(w.kept("screen", null)).toBe("Kept on this screen until you end the call");
    expect(w.kept("device", "3:42 PM")).toBe("Saved on this device at 3:42 PM");
    expect(w.offline("device")).toContain("No connection");
  });
});
