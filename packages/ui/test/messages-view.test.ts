import { describe, expect, it } from "vitest";
import type { ConversationSummary, Message } from "@tendline/contracts";
import { fieldFormat, fieldWords } from "@tendline/i18n";
import { conversationRows, shortWhen, threadItems } from "../src/components/messages/view.ts";

// Synthetic colleagues only.
const f = fieldFormat("en");
const w = fieldWords("en").chat;
const today = "2026-12-23";
const at = (day: string, time: string) => ({ day, time });

const direct: ConversationSummary = { id: "c1", kind: "direct", name: null, others: [{ id: "s1", name: "Harpreet Mann", current: true }], lastAt: at(today, "14:14"), unread: 3 };
const group: ConversationSummary = {
  id: "c2",
  kind: "group",
  name: "Fresno BCBAs",
  others: [
    { id: "s2", name: "Jerome Batiste", current: true },
    { id: "s3", name: "Alyssa Kimura", current: true },
    { id: "s4", name: "Marcus Bell", current: true },
  ],
  lastAt: at("2026-12-19", "09:00"),
  unread: 0,
};
const quiet: ConversationSummary = { id: "c3", kind: "direct", name: null, others: [{ id: "s5", name: "Kim Osei", current: true }], lastAt: null, unread: 0 };

const msg = (id: string, sender: string, day: string, time: string, mine = false): Message => ({
  id,
  sender: { id: sender, name: sender === "me" ? "Tara Lund" : "Jerome Batiste" },
  body: `Message ${id}`,
  sentAt: at(day, time),
  mine,
  can: { remove: mine },
});

describe("Team messages list (MSG-01, MSG-03)", () => {
  it("MSG-03 a row says who, their role or the group's size, when, and how many are unread, never a message's words", () => {
    const [a, b, c] = conversationRows([direct, group, quiet], { s1: "BCBA" }, today, f, w);
    expect(a).toMatchObject({ name: "Harpreet Mann", sub: "BCBA", when: "2:14\u00a0PM", unread: 3, group: false, avatars: ["Harpreet Mann"] });
    expect(a?.label).toBe("Open the conversation with Harpreet Mann, 3 unread");
    expect(b).toMatchObject({ name: "Fresno BCBAs", sub: "4 people", when: "Sat", group: true, avatars: ["Jerome Batiste", "Alyssa Kimura"] });
    expect(c).toMatchObject({ sub: "No message yet", when: null });
    expect(JSON.stringify([a, b, c])).not.toContain("Message ");
  });

  it("MSG-01 the find box matches a group by anyone in it", () => {
    const [, b] = conversationRows([direct, group], {}, today, f, w);
    expect(b?.search).toContain("marcus bell");
  });

  it("MSG-03 an older day shows its weekday within the week, then the month and day, then the year", () => {
    expect(shortWhen(at("2026-12-22", "08:00"), today, f)).toBe("Tue");
    expect(shortWhen(at("2026-12-10", "08:00"), today, f)).toBe("Dec 10");
    expect(shortWhen(at("2025-11-03", "08:00"), today, f)).toBe("November 3, 2025");
  });
});

describe("Team messages conversation (MSG-01, MSG-03)", () => {
  it("MSG-01 a line names each day, and one sender's messages within 10 minutes share one name line", () => {
    const items = threadItems(
      [msg("1", "s2", "2026-12-22", "16:05"), msg("2", "s2", "2026-12-23", "13:58"), msg("3", "s2", "2026-12-23", "14:02"), msg("4", "s2", "2026-12-23", "14:30"), msg("5", "me", "2026-12-23", "14:31", true)],
      today,
      f,
    );
    expect(items.map((i) => (i.kind === "day" ? i.label : `${i.id}:${i.first ? "F" : ""}${i.last ? "L" : ""}`))).toEqual([
      "Tuesday, December 22",
      "1:FL",
      "Today",
      "2:F",
      "3:L",
      "4:FL",
      "5:FL",
    ]);
  });

  it("MSG-03 only the sender's own recent message can be taken back", () => {
    const items = threadItems([msg("1", "s2", today, "10:00"), msg("2", "me", today, "10:01", true)], today, f);
    expect(items.filter((i) => i.kind === "message" && i.canRemove).map((i) => (i.kind === "message" ? i.id : ""))).toEqual(["2"]);
  });
});
