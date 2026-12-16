import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { authWords } from "@tendline/i18n";
import { TwoStepSetup } from "../src/components/auth/two-step-setup";

const src = readFileSync(new URL("../src/components/auth/two-step-setup.tsx", import.meta.url), "utf8");

describe("S02 F02 C02 two-step setup", () => {
  it("PLAT-01 PLAT-08 shows the three steps with no scroll box", () => {
    const html = renderToStaticMarkup(<TwoStepSetup lang="en" home="/today" />);
    expect(html).toContain("overflow-visible");
    expect(html).toContain(authWords("en").stepScan);
  });

  it("PLAT-01 PLAT-08 on a phone opens the authenticator app instead of a code it cannot scan, and the key copies at every width", () => {
    expect(src).toContain('className="shrink-0 max-sm:hidden"');
    expect(src).toContain('<a href={uri} className="btn btn-block">');
    expect(src).toContain("copyKey()");
    for (const lang of ["en", "es"] as const) {
      const t = authWords(lang);
      for (const w of [t.phoneLede, t.addToApp, t.addToAppHint, t.manualKeyPhone, t.copyKey, t.keyCopied]) expect(w.length).toBeGreaterThan(3);
      expect(t.addToApp.split(" ").length).toBeLessThanOrEqual(4);
    }
  });
});
