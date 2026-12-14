import { describe, expect, it } from "vitest";
import type { Notification } from "@tendline/contracts";
import { noticeDays } from "../app/notifications/days";

const notice = (id: string, day: string, time: string): Notification => ({
  id,
  kind: "referral_overdue",
  at: { day, time },
  read: false,
  href: `/referrals?referral=${id}`,
  subject: "Vang, Itzel",
  service: "fbs",
  days: null,
});

describe("noticeDays", () => {
  it("PLAT-04 groups notices under Today, Yesterday and earlier days, newest first", () => {
    const days = noticeDays(
      [notice("a", "2026-12-14", "09:10"), notice("b", "2026-12-14", "00:05"), notice("c", "2026-12-13", "23:59"), notice("d", "2026-12-11", "22:05"), notice("e", "2026-12-11", "08:00")],
      "2026-12-14",
    );
    expect(days.map((d) => [d.day, d.when, d.items.map((n) => n.id).join("")])).toEqual([
      ["2026-12-14", "today", "ab"],
      ["2026-12-13", "yesterday", "c"],
      ["2026-12-11", "earlier", "de"],
    ]);
  });

  it("PLAT-04 gives no days when there are no notices", () => {
    expect(noticeDays([], "2026-12-14")).toEqual([]);
  });
});
