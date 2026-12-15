import { describe, expect, it } from "vitest";
import { mailWords } from "@tendline/i18n";

describe("TEN-02 PLAT-10 domain steps count words", () => {
  for (const lang of ["en", "es"] as const) {
    const w = mailWords(lang).domainSteps;
    it(`${lang}: one record never reads as two`, () => {
      expect(w.preheader("app.example.org", 1)).not.toMatch(/two|dos|\b2\b/i);
      expect(w.after(1)).not.toMatch(/both|ambos|records are|registros estén/i);
      expect(w.preheader("app.example.org", 2)).toMatch(/2/);
    });
  }
});
