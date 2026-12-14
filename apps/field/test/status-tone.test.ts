// PLAT-08 (F14): a visit's status badge uses the same colours as Today and the
// office app: done and paid green, sent back red, missed amber, the rest grey.
import { describe, expect, it } from "vitest";
import { statusTone } from "../components/state-label";

describe("visit status tones", () => {
  it("PLAT-08 colours each visit status the same way on every field screen", () => {
    expect(statusTone("approved")).toBe("ok");
    expect(statusTone("billed")).toBe("ok");
    expect(statusTone("locked")).toBe("ok");
    expect(statusTone("sent_back")).toBe("error");
    expect(statusTone("missed")).toBe("warning");
    for (const s of ["scheduled", "in_progress", "submitted", "cancelled"] as const) expect(statusTone(s)).toBe("muted");
  });
});
