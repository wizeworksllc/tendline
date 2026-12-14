import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";
import { daysWaiting, waitingSince } from "../app/approvals/waiting";

const visit = { checkOut: { day: "2026-10-09", time: "13:56" }, scheduledEnd: { day: "2026-10-09", time: "14:00" } };

describe("approvals waiting time", () => {
  it("APPR-02 counts a visit's wait from its check-out", () => {
    expect(daysWaiting(waitingSince(visit, null), "2026-12-14")).toBe(66);
  });

  it("APPR-02 counts from the scheduled end when the visit was never checked out", () => {
    expect(waitingSince({ ...visit, checkOut: null }, null)).toBe("2026-10-09");
  });

  it("APPR-03 APPR-04 counts from the last send-back or reopening, not the check-out", () => {
    expect(waitingSince(visit, { decision: "sent_back", at: { day: "2026-12-01", time: "09:00" } })).toBe("2026-12-01");
    expect(waitingSince(visit, { decision: "reopened", at: { day: "2026-12-10", time: "09:00" } })).toBe("2026-12-10");
    expect(waitingSince(visit, { decision: "auto_approved", at: { day: "2026-12-10", time: "09:00" } })).toBe("2026-10-09");
  });

  it("APPR-02 never shows a negative wait", () => {
    expect(daysWaiting("2026-12-15", "2026-12-14")).toBe(0);
  });

  it("APPR-02 says the wait in short words, in English and Spanish", () => {
    const en = staffWords("en").visits.approvals;
    const es = staffWords("es").visits.approvals;
    expect([en.waited(0), en.waited(1), en.waited(66)]).toEqual(["Today", "1 day", "66 days"]);
    expect(en.waitingSince(66)).toBe("Waiting 66 days");
    expect(es.waitingSince(1)).toBe("Espera 1 día");
  });

  it("APPR-01 puts the counts on one short line", () => {
    const en = staffWords("en").visits.approvals;
    expect([en.toReview(28), en.sentBackCount(6), en.autoCount(44, 7)].join(" · ")).toBe("28 to review · 6 sent back · 44 approved automatically this week");
    expect(en.toReview(0)).toBe("Nothing to review");
  });
});
