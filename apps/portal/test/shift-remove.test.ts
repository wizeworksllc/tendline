// PORTAL-04: removing a shift asks first (the dialog), then says "Shift removed" with Undo, which puts the same shift back.
import { describe, expect, it } from "vitest";
import type { PortalShiftInput } from "@tendline/contracts";
import { portalWords } from "@tendline/i18n";
import type { ShiftResult } from "@/app/shifts/actions";
import { removeWithUndo, type Toasts } from "@/app/shifts/[id]/remove-flow";
import { shiftName } from "@/app/shifts/shift-text";

const t = portalWords("en");
const shift = { id: "s1", personId: "p1", name: "Kou Xiong", facilityId: "f1", start: { day: "2026-12-14", time: "07:00" }, end: { day: "2026-12-14", time: "15:00" } };

function steps(remove: ShiftResult, restore: ShiftResult) {
  const seen = { removed: [] as string[], restored: [] as PortalShiftInput[], went: [] as string[], refreshed: 0, toasts: [] as Parameters<Toasts["add"]>[0][], closed: [] as string[] };
  return {
    seen,
    steps: {
      remove: async (id: string) => (seen.removed.push(id), remove),
      restore: async (input: PortalShiftInput) => (seen.restored.push(input), restore),
      toast: { add: (x: Parameters<Toasts["add"]>[0]) => `t${seen.toasts.push(x)}`, close: (id: string) => void seen.closed.push(id) },
      go: (href: string) => void seen.went.push(href),
      back: "/shifts/month?on=2026-12-14",
      refresh: () => void seen.refreshed++,
      t,
    },
  };
}

describe("remove a shift (PORTAL-04)", () => {
  it("PORTAL-04 a removed shift goes back to the view it was opened from with Shift removed, and Undo adds the same shift again", async () => {
    const { seen, steps: s } = steps({ ok: true, from: "2026-12-14" }, { ok: true, from: "2026-12-14" });
    expect(await removeWithUndo(shift, s)).toBeNull();
    expect(seen.removed).toEqual(["s1"]);
    expect(seen.went).toEqual(["/shifts/month?on=2026-12-14"]);
    expect(seen.toasts).toHaveLength(1);
    const [removed] = seen.toasts;
    expect(removed!.title).toBe("Shift removed");
    expect(removed!.actionProps!.children).toBe("Undo");

    removed!.actionProps!.onClick();
    await new Promise((r) => setTimeout(r, 0));
    expect(seen.restored).toEqual([{ personId: "p1", facilityId: "f1", start: shift.start, end: shift.end }]);
    expect(seen.toasts.map((x) => x.title)).toEqual(["Shift removed", "Shift put back"]);
    // Undo closes "Shift removed" so it does not stay beside "Shift put back" (page review P08).
    expect(seen.closed).toEqual(["t1"]);
    expect(seen.refreshed).toBe(1);
  });

  it("PORTAL-04 a refused remove stays in the dialog with the reason; a refused Undo says why and stays", async () => {
    const refused = steps({ ok: false, message: null }, { ok: true, from: "2026-12-14" });
    expect(await removeWithUndo(shift, refused.steps)).toBe("The shift was not removed. Try again.");
    expect(refused.seen.went).toEqual([]);
    expect(refused.seen.toasts).toEqual([]);

    const taken = steps({ ok: true, from: "2026-12-14" }, { ok: false, message: "This person already has a shift at that time" });
    await removeWithUndo(shift, taken.steps);
    taken.seen.toasts[0]!.actionProps!.onClick();
    await new Promise((r) => setTimeout(r, 0));
    expect(taken.seen.toasts[1]).toEqual({ title: "This person already has a shift at that time", type: "error", timeout: 0 });
    expect(taken.seen.refreshed).toBe(0);
  });

  it("PORTAL-04 a shift row and the confirm name the shift: person, day and times", () => {
    expect(shiftName(shift, "en", t)).toBe("Kou Xiong, Mon, December 14, 7:00 AM to 3:00 PM");
    expect(shiftName({ ...shift, end: { day: "2026-12-15", time: "07:00" } }, "en", t)).toBe("Kou Xiong, Mon, December 14, 7:00 AM to 7:00 AM (next day)");
  });
});
