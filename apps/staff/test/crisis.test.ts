import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";
import { followUpBadge, span } from "../lib/crisis";

const staff = { id: "s1", name: "Lena Ochoa" };
/** The clock may put a narrow no-break space before AM or PM. */
const plain = (s: string) => s.replace(/\s/g, " ");

describe("crisis line words", () => {
  it("CRISIS-04 D-62 shows a follow-up as a one- or two-word badge, with the person apart from it", () => {
    expect(followUpBadge({ kind: "visit", staff, note: "", doneOn: null }, "en")).toEqual({ text: "Visit", tone: "warning", who: "Lena Ochoa" });
    expect(followUpBadge({ kind: "task", staff: null, note: "", doneOn: null }, "en")).toEqual({ text: "Task", tone: "warning", who: null });
    expect(followUpBadge({ kind: "visit", staff, note: "", doneOn: "2026-12-12" }, "en")).toEqual({ text: "Visit done", tone: "ok", who: "Lena Ochoa" });
    expect(followUpBadge({ kind: "none", staff: null, note: "", doneOn: null }, "en")).toBeNull();
    for (const lang of ["en", "es"] as const) {
      for (const kind of ["visit", "task"] as const) {
        for (const doneOn of [null, "2026-12-12"]) {
          expect(followUpBadge({ kind, staff, note: "", doneOn }, lang)!.text.split(" ").length).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it("CRISIS-01 writes a shift short, and names the date of one that began before the week shown", () => {
    const shift = { start: { day: "2026-12-11", time: "08:00" }, end: { day: "2026-12-14", time: "08:00" } };
    expect(plain(span(shift, "en"))).toBe("Fri 8 AM – Mon 8 AM");
    expect(plain(span(shift, "en", "2026-12-14"))).toBe("Dec 11, 8 AM – Mon 8 AM");
  });

  it("CRISIS-01 D-62 keeps the roster's gap badge to one word", () => {
    expect(staffWords("en").office.crisis.needsSomeone).toBe("Unfilled");
    expect(staffWords("es").office.crisis.needsSomeone.split(" ").length).toBeLessThanOrEqual(2);
  });

  it("CRISIS-04 counts open follow-ups and calls in the line under the Crisis calls title", () => {
    const en = staffWords("en").office.crisis.calls;
    expect(en.lede(4, 29)).toBe("4 open follow-ups · 29 calls");
    expect(en.lede(1, 1)).toBe("1 open follow-up · 1 call");
    expect(staffWords("es").office.crisis.calls.lede(4, 29)).toBe("4 seguimientos abiertos · 29 llamadas");
  });
});
