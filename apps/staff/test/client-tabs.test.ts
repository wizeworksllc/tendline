import { describe, expect, it } from "vitest";
import { isDialablePhone } from "@tendline/contracts";
import { staffFormat, staffWords } from "@tendline/i18n";
import { releaseState } from "../app/individuals/[id]/(record)/contacts/release-state";
import { fileSize } from "../lib/format";

describe("client record tabs (CLIENT-01, CLIENT-04, CLIENT-07)", () => {
  it("CLIENT-04 prints only a crisis line people can dial", () => {
    expect(isDialablePhone("(559) 555-0142")).toBe(true);
    expect(isDialablePhone("+1 559-555-0142")).toBe(true);
    expect(isDialablePhone("988")).toBe(true);
    expect(isDialablePhone("(000) 000-0000")).toBe(false);
    expect(isDialablePhone("(000) 000-0001")).toBe(false);
    expect(isDialablePhone("")).toBe(false);
    expect(isDialablePhone(null)).toBe(false);
  });

  it("CLIENT-07 shows file sizes in KB and MB, never bytes", () => {
    expect(fileSize(723)).toBe("1 KB");
    expect(fileSize(840 * 1024)).toBe("840 KB");
    expect(fileSize(2.4 * 1024 * 1024)).toBe("2.4 MB");
  });

  it("CLIENT-01 gives each contact a one- or two-word sharing badge, with the date beside it", () => {
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).clients.contacts;
      const f = staffFormat(lang);
      const states = [
        releaseState({ relationship: "guardian", releaseExpiresOn: null }, "2026-12-14", w, f),
        releaseState({ relationship: "other", releaseExpiresOn: null }, "2026-12-14", w, f),
        releaseState({ relationship: "other", releaseExpiresOn: "2026-11-01" }, "2026-12-14", w, f),
        releaseState({ relationship: "other", releaseExpiresOn: "2027-06-01" }, "2026-12-14", w, f),
      ];
      for (const s of states) expect(s.text.split(/\s+/).length, s.text).toBeLessThanOrEqual(2);
      expect(states.map((s) => s.tone)).toEqual(["ok", "warning", "error", "ok"]);
      expect(states[2]!.detail).toContain(f.dateShort("2026-11-01"));
      expect(states[3]!.detail).toContain(f.dateShort("2027-06-01"));
      // A release ending within 30 days warns.
      expect(releaseState({ relationship: "other", releaseExpiresOn: "2026-12-30" }, "2026-12-14", w, f).tone).toBe("warning");
    }
  });
});
