import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";
import { clockLinks, clockState, left } from "../lib/referrals";
import { credentialLine } from "../lib/staff";
import { visitState } from "../lib/visits";
import { unitsOf } from "../lib/format";
import { panelRows, sortTasks, stripTiles, taskGroup, todaySummary, TODAY_CLASS } from "../lib/today";

describe("Today's words (DASH-01, DASH-02)", () => {
  it("DASH-02 REF-04 says days past 48 hours, hours under it", () => {
    expect(left(120 * 60, "en")).toBe("5\u00a0days");
    expect(left(120 * 60, "es")).toBe("5\u00a0días");
    expect(left(48 * 60, "en")).toBe("2\u00a0days");
    expect(left(70, "en")).toBe("1\u00a0h\u00a010\u00a0min");
    expect(left(47 * 60, "en")).toBe("47 h");
    const r = { status: "new", minutesLeft: -75 * 60, receivedAt: { day: "2026-12-01", time: "09:00" }, respondBy: { day: "2026-12-02", time: "09:00" }, respondedAt: null, answeredInMinutes: null, answeredLateMinutes: null } as const;
    expect(clockState(r, "en").text).toBe("Overdue by 3\u00a0days");
  });

  it("DASH-01 VISIT-04 D-62 a flagged visit's badge is short", () => {
    const v = { status: "submitted", verification: "flagged", flags: [{ code: "MANUAL_CHECKIN" }], late: false } as const;
    expect(visitState(v as never, "en").text).toBe("Manual check-in");
    expect(visitState({ ...v, flags: [{ code: "UNITS_EXCEEDED" }] } as never, "en").text).toBe("Over units");
  });

  it("STAFF-02 D-62 a credential badge is one word; the name and when read under it", () => {
    const line = credentialLine({ state: "expiring", days: 15, typeName: "Safety-Care", problems: 2 } as never, "en");
    expect(line).toEqual({ text: "Expiring", tone: "warning", name: "Safety-Care", when: "in 15 days", more: 1 });
    expect(credentialLine({ state: "expired", days: -16, typeName: "CPR", problems: 1 } as never, "en")).toMatchObject({ text: "Expired", when: "16 days ago" });
    expect(credentialLine({ state: "missing", days: null, typeName: "CPR", problems: 1 } as never, "es")).toMatchObject({ text: "Falta", when: null });
    expect(credentialLine({ state: "current", days: null, typeName: null, problems: 0 } as never, "en").text).toBe("Current");
  });

  it("DASH-01 AUTH-03 says units used where no heading does", () => {
    expect(unitsOf(32, 160, "15min", "en", true)).toBe("32 of 160 units used");
    expect(unitsOf(32, 160, "15min", "es", true)).toBe("32 de 160 unidades usadas");
    expect(unitsOf(32, 160, "15min", "en")).toBe("32 of 160 units");
  });

  it("DASH-02 D-62 Referrals on the clock has one link per list", () => {
    // Every referral on the clock is late: "See all" opens the late list, no second line.
    expect(clockLinks(4, 4)).toEqual({ all: "/referrals?due=late", late: null });
    // Some are late: "See all" opens the queue, one short line opens the late ones.
    expect(clockLinks(4, 1)).toEqual({ all: "/referrals", late: "/referrals?due=late" });
    expect(clockLinks(4, 0)).toEqual({ all: "/referrals", late: null });
    expect(clockLinks(0, 0)).toEqual({ all: null, late: null });
  });

  it("DASH-01 DASH-03 D-62 every panel's link says how many it opens, in both languages", () => {
    const en = staffWords("en").visits.today;
    const es = staffWords("es").visits.today;
    expect(en.seeAll(3)).toBe("See all 3");
    expect(en.seeAll(1)).toBe("Open");
    expect(es.seeAll(3)).toBe("Ver todo (3)");
    expect(es.seeAll(1)).toBe("Abrir");
    expect(en.seeLate(2)).toBe("2 late");
    expect(es.seeLate(1)).toBe("1 vencido");
    expect(es.seeLate(2)).toBe("2 vencidos");
  });
});

describe("Today, layout A (DASH-01, DASH-02, DASH-03, D-63)", () => {
  const counts = { all: 6, attention: 1, upcoming: 2, done: 3, cancelled: 0 };

  it("DASH-01 D-63 the strip shows the visits to start, under way and done, and who is on call, each linking to its list", () => {
    const tiles = stripTiles({ counts, inProgress: 1, onCall: { name: "Priya Natarajan", until: "8 AM tomorrow" } }, "en");
    expect(tiles.map((x) => [x.key, x.value, x.label, x.href])).toEqual([
      ["to_start", "2", "To start", "/visits?view=upcoming"],
      ["in_progress", "1", "In progress", "/visits"],
      ["done", "3", "Done today", "/visits?view=done"],
      ["on_call", "Priya Natarajan", "On call now", "/crisis"],
    ]);
    expect(tiles[3]!.note).toBe("Until 8 AM tomorrow");
    const es = stripTiles({ counts, inProgress: 1, onCall: { name: null, until: null } }, "es");
    expect(es.map((x) => x.label)).toEqual(["Por empezar", "En curso", "Hechas hoy", "De guardia ahora"]);
    expect(es[3]).toMatchObject({ value: "Nadie", note: undefined });
  });

  it("DASH-02 DASH-03 D-63 the strip follows the reader's roles", () => {
    // No schedule: no visit tiles. No crisis line or roster: no on-call tile.
    expect(stripTiles({ counts: null, inProgress: 0, onCall: { name: "Priya Natarajan", until: "8 AM" } }, "en").map((x) => x.key)).toEqual(["on_call"]);
    expect(stripTiles({ counts, inProgress: 0, onCall: null }, "en").map((x) => x.key)).toEqual(["to_start", "in_progress", "done"]);
    expect(stripTiles({ counts: null, inProgress: 0, onCall: null }, "en")).toEqual([]);
  });

  it("DASH-01 D-63 no number shows twice: the strip leaves the day's total to Today's visits, the summary leaves the count to Needs you", () => {
    const tiles = stripTiles({ counts, inProgress: 1, onCall: null }, "en");
    expect(tiles.some((x) => x.value === String(counts.all))).toBe(false);
    const tasks = [
      { key: "unauthorized", tone: "error" as const },
      { key: "lapsed", tone: "error" as const },
      { key: "sent-back", tone: "warning" as const },
      { key: "month-end", tone: "warning" as const },
      { key: "expiring", tone: "warning" as const },
    ];
    expect(todaySummary(tasks, "en")).toBe("2 things block billing or work. Start there.");
    expect(todaySummary(tasks, "en")).not.toContain(String(tasks.length));
    expect(todaySummary(tasks.slice(2), "es")).toBe("Nada frena la facturación ni el trabajo hoy.");
    expect(todaySummary([], "en")).toBe("Nothing needs you.");
  });

  it("DASH-01 D-63 Needs you runs in a fixed order: urgent today, then this week", () => {
    const tasks = [
      { key: "crisis-calls", tone: "info" as const },
      { key: "sent-back", tone: "warning" as const },
      { key: "lapsed", tone: "error" as const },
      { key: "sign-1", tone: "sign" as const },
      { key: "late", tone: "warning" as const },
      { key: "setup", tone: "warning" as const },
    ];
    expect(sortTasks(tasks).map((x) => x.key)).toEqual(["late", "lapsed", "setup", "sent-back", "sign-1", "crisis-calls"]);
    expect(sortTasks(tasks).map(taskGroup)).toEqual(["urgent", "urgent", "urgent", "week", "week", "week"]);
  });

  it("DASH-02 DASH-03 D-63 panels sit in even rows of at most four", () => {
    expect(panelRows(0)).toEqual([]);
    expect(panelRows(1)).toEqual([1]);
    expect(panelRows(4)).toEqual([4]);
    expect(panelRows(5)).toEqual([3, 2]);
    expect(panelRows(6)).toEqual([3, 3]);
    expect(panelRows(7)).toEqual([4, 3]);
    expect(panelRows(9)).toEqual([3, 3, 3]);
  });

  it("DASH-01 D-63 on a phone each panel is one row whose name says its count", () => {
    const t = staffWords("en").visits.today;
    expect(t.counted(t.notesOverdue, 21)).toBe("Service logs overdue · 21");
    expect(staffWords("es").visits.today.counted(staffWords("es").visits.today.referralsLate, 4)).toBe("Referidos vencidos · 4");
  });

  it("DASH-01 D-63 the day's last line says what tomorrow holds", () => {
    const t = staffWords("en").visits.today;
    expect(t.tomorrow(6, "8:30 AM")).toBe("Nothing else today. Tomorrow: 6 visits, the first at 8:30 AM.");
    expect(t.tomorrow(0, "")).toBe("Nothing else today. No visits booked tomorrow.");
    expect(staffWords("es").visits.today.tomorrow(1, "8:30 a. m.")).toBe("Nada más hoy. Mañana: 1 visita, a las 8:30 a. m.");
    expect(t.tomorrow(1, "8:30 AM")).toBe("Nothing else today. Tomorrow: 1 visit, at 8:30 AM.");
  });
});

describe("Today, round 4 layout (DASH-01, DASH-02, D-63)", () => {
  const has = (cls: string, ...want: string[]) => want.every((w) => cls.split(/\s+/).includes(w));

  it("DASH-01: a card's heading body never takes the spare height, so its rows start under the heading", () => {
    expect(has(TODAY_CLASS.cardHead, "flex-none")).toBe(true);
  });

  it("DASH-02: each panel is a size container, and a badge row stacks under 20 rem and sits beside the name above it", () => {
    expect(has(TODAY_CLASS.panel, "@container", "h-full")).toBe(true);
    expect(has(TODAY_CLASS.badgeRow, "flex-col", "@xs:flex-row")).toBe(true);
    // Stacked, the words keep the full width; side by side, they take what the badge leaves.
    expect(has(TODAY_CLASS.badgeText, "flex-none", "@xs:flex-1", "min-w-0")).toBe(true);
    expect(has(TODAY_CLASS.badgeSlot, "@xs:shrink-0")).toBe(true);
  });

  it("DASH-01: a strip tile looks like a link: hover tint, a focus ring when its link has keyboard focus, a chevron", () => {
    expect(has(TODAY_CLASS.tile, "relative", "hover:bg-base-200", "has-[a:focus-visible]:outline-2")).toBe(true);
    expect(has(TODAY_CLASS.tileLink, "after:absolute", "after:inset-0")).toBe(true);
    expect(has(TODAY_CLASS.tileMark, "pointer-events-none", "absolute")).toBe(true);
  });

  it("DASH-01: the on-call name wraps to two lines and is never cut with an ellipsis", () => {
    expect(has(TODAY_CLASS.tileValueWraps, "line-clamp-2")).toBe(true);
    expect(TODAY_CLASS.tileValueWraps).not.toMatch(/\btruncate\b/);
  });
});
