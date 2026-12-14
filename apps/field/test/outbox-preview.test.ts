import { describe, expect, it } from "vitest";
import { outboxPreviewAllowed, previewEntries } from "@/lib/outbox-preview";

describe("PLAT-08 outbox preview for the page review", () => {
  it("PLAT-08 shows the sample items on dev when asked", () => {
    expect(outboxPreviewAllowed({ TENDLINE_ENV: "dev" }, "1")).toBe(true);
  });

  it("PLAT-08 is off outside dev, whatever the link says", () => {
    for (const env of ["staging", "prod", "production", "", undefined]) {
      expect(outboxPreviewAllowed({ TENDLINE_ENV: env }, "1")).toBe(false);
    }
  });

  it("PLAT-08 is off on dev unless the link asks for it", () => {
    for (const p of [undefined, "", "0", "true", "yes"]) expect(outboxPreviewAllowed({ TENDLINE_ENV: "dev" }, p)).toBe(false);
  });

  it("PLAT-08 has two items waiting and one not accepted, with made-up initials only", () => {
    const items = previewEntries(Date.parse("2026-12-14T20:00:00Z"));
    expect(items.filter((e) => e.refused === null)).toHaveLength(2);
    expect(items.filter((e) => e.refused !== null)).toHaveLength(1);
    for (const e of items) expect(e.label.client).toMatch(/^[\p{L} ]+ [A-Z]\.$/u);
  });
});
