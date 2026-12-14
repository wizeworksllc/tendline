// CONTENT-02 (F21): pinned announcements come first; the rest stay newest first.
import { describe, expect, it } from "vitest";
import { pinnedFirst } from "../app/library/order";

describe("News and library order", () => {
  it("CONTENT-02 puts pinned items first and keeps the newest-first order of the rest", () => {
    const newestFirst = [
      { id: "roster", pinned: false },
      { id: "closed", pinned: false },
      { id: "mileage", pinned: true },
      { id: "old", pinned: false },
    ];
    expect(pinnedFirst(newestFirst).map((x) => x.id)).toEqual(["mileage", "roster", "closed", "old"]);
  });

  it("CONTENT-02 keeps two pinned items in their own newest-first order", () => {
    const items = [
      { id: "a", pinned: true },
      { id: "b", pinned: false },
      { id: "c", pinned: true },
    ];
    expect(pinnedFirst(items).map((x) => x.id)).toEqual(["a", "c", "b"]);
  });

  it("CONTENT-02 does not change the list it was given", () => {
    const items = [{ id: "a", pinned: false }, { id: "b", pinned: true }];
    pinnedFirst(items);
    expect(items.map((x) => x.id)).toEqual(["a", "b"]);
  });
});
