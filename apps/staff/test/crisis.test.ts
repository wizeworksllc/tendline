import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";
import { followUpBadge, phoneStart, rosterColumns, span, spanLines } from "../lib/crisis";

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
    // A roster card: the start, then the end, on two set lines.
    expect(spanLines(shift, "en").map(plain)).toEqual(["Fri 8 AM", "to Mon 8 AM"]);
    expect(spanLines(shift, "en", "2026-12-14").map(plain)).toEqual(["Dec 11, 8 AM", "to Mon 8 AM"]);
    expect(plain(spanLines(shift, "es")[1]).startsWith("hasta ")).toBe(true);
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

  it("CRISIS-01 lays the roster out as one even row when wide, two or three to a row in the middle, and one under another on a phone", () => {
    expect(rosterColumns(6)).toBe("grid grid-cols-1 gap-3 @lg:grid-cols-3 @4xl:grid-cols-6");
    expect(rosterColumns(7)).toContain("@4xl:grid-cols-7");
    expect(rosterColumns(4)).toContain("@lg:grid-cols-2");
    expect(rosterColumns(1)).toContain("@4xl:grid-cols-1");
    // More than a week of slots still fits seven to a row.
    expect(rosterColumns(9)).toContain("@4xl:grid-cols-7");
    // In the middle no count leaves one card alone on its last row.
    for (let n = 2; n <= 7; n++) {
      const cols = Number(/@lg:grid-cols-(\d)/.exec(rosterColumns(n))![1]);
      expect(n % cols === 0 || n % cols >= 2, `${n} cards in ${cols} columns`).toBe(true);
    }
  });

  it("CRISIS-01 starts a phone's roster at the shift on now, or the first of a week that is over", () => {
    const day = (d: string) => ({ end: { day: d, time: "08:00" } });
    const week = [day("2026-12-15"), day("2026-12-16"), day("2026-12-17"), day("2026-12-18")];
    expect(phoneStart(week, { day: "2026-12-15", time: "21:00" })).toBe(1);
    expect(phoneStart(week, { day: "2026-12-14", time: "09:00" })).toBe(0);
    expect(phoneStart(week, { day: "2026-12-20", time: "09:00" })).toBe(0);
  });

  it("CRISIS-01 names the phone roster's button with the week's count, in English and Spanish", () => {
    expect(staffWords("en").office.crisis.seeWeek).toBe("See whole week");
    expect(staffWords("es").office.crisis.seeWeek).toBe("Ver toda la semana");
  });
});

describe("S26 log a call form", () => {
  it("CRISIS-02 PLAT-08 checks its own required fields, never the browser's bubble under the band", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../app/crisis/call-form.tsx", import.meta.url), "utf8");
    expect(src).toContain("noValidate");
    expect(src).toContain('scrollIntoView({ block: "center" })');
    expect(src).toContain("setFocusOn({ name: first })");
    expect(src).toContain('stick="top-14 lg:-top-7"');
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).office.crisis.call;
      expect(Object.keys(w.missing).sort()).toEqual(["caller", "concerns", "day", "followUpStaffId", "situation", "takenBy", "time"]);
      expect(w.lengthHint.length).toBeGreaterThan(10);
    }
  });
});

describe("S26 a field keeps what is typed when its error clears", () => {
  it("PLAT-08 TextField renders a plain input, so the status never wraps it in a new group", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../components/form-dialog.tsx", import.meta.url), "utf8");
    expect(src).toContain('render={<input className={mono ? "input font-mono" : "input"} />}');
  });
});
