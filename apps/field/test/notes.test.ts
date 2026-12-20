// The Session notes page's own rules (VISIT-19, D-99).
import { describe, expect, it } from "vitest";
import type { MyNoteRow, NoteGroup } from "@tendline/contracts";
import { groupNotes, nextOwed, notesHref } from "@/lib/notes";

const FRIDAY = "2026-12-18";
const row = (id: string, group: NoteGroup, day = FRIDAY, approvedOn: string | null = null) =>
  ({
    visit: { id, scheduledStart: { day, time: "09:00" } },
    group,
    answered: null,
    dueAt: null,
    sentBack: null,
    signedAt: null,
    approvedAt: approvedOn ? { day: approvedOn, time: "10:00" } : null,
  }) as unknown as MyNoteRow;

describe("the Session notes page", () => {
  it("VISIT-19 keeps the tab, the open note and Approved's individual in the address (D-99)", () => {
    expect(notesHref("todo")).toBe("/notes");
    expect(notesHref("todo", { open: "a" })).toBe("/notes?open=a");
    expect(notesHref("approved", { client: "c", open: "a" })).toBe("/notes?view=approved&client=c&open=a");
    expect(notesHref("review", { client: null })).toBe("/notes?view=review");
  });

  it("VISIT-19 puts owed notes under their group and approved notes under the week they were approved", () => {
    const rows = [
      row("1", "sent_back"),
      row("2", "late"),
      row("3", "to_finish"),
      row("4", "to_finish"),
    ];
    expect(groupNotes(rows, FRIDAY).map((g) => [g.heading, g.rows.length])).toEqual([
      ["sent_back", 1],
      ["late", 1],
      ["to_finish", 2],
    ]);
    const approved = [
      row("a", "approved", "2026-12-10", "2026-12-15"),
      row("b", "approved", "2026-12-09"),
      row("c", "approved", "2026-11-30"),
    ];
    expect(groupNotes(approved, FRIDAY).map((g) => [g.heading, g.rows.map((r) => r.visit.id)])).toEqual([
      ["thisWeek", ["a"]],
      ["lastWeek", ["b"]],
      ["earlier", ["c"]],
    ]);
    expect(groupNotes([], FRIDAY)).toEqual([]);
  });

  it("VISIT-19 opens the next owed note after one is signed, and none when it was the last (D-99)", () => {
    const rows = [row("1", "sent_back"), row("2", "late"), row("3", "to_finish"), row("r", "review")];
    expect(nextOwed(rows, "1")).toBe("2");
    expect(nextOwed(rows, "3")).toBe("1");
    expect(nextOwed([row("1", "late"), row("r", "review")], "1")).toBeNull();
  });
});
