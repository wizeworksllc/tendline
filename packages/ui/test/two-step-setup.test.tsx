import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { authWords, wizardParts } from "@tendline/i18n";
import { TwoStepSetup } from "../src/components/auth/two-step-setup";

const src = readFileSync(new URL("../src/components/auth/two-step-setup.tsx", import.meta.url), "utf8");

describe("S02 F02 C02 two-step setup", () => {
  it("PLAT-01 PLAT-08 shows the three steps with no scroll box", () => {
    const html = renderToStaticMarkup(<TwoStepSetup lang="en" home="/today" />);
    expect(html).toContain("overflow-visible");
    expect(html).toContain(authWords("en").stepScan);
  });

  it("PLAT-01 PLAT-08 D-174 says which step it is, by number and name, and the one button names the next step", () => {
    for (const lang of ["en", "es"] as const) {
      const t = authWords(lang);
      const w = wizardParts[lang];
      const html = renderToStaticMarkup(<TwoStepSetup lang={lang} home="/today" />);
      expect(html).toContain("<h1");
      expect(html).toContain(w.stepOf(1, 3, t.stepPassword));
      expect(html).toContain(w.next(t.stepScan));
      expect(html.match(/aria-current="step"/g)).toHaveLength(1);
      // No Back on the first step, and no Submit or Save alone.
      expect(html).not.toContain(`>${w.back}<`);
      expect(html.match(/type="submit"/g)).toHaveLength(1);
    }
    expect(wizardParts.en.stepOf(2, 3, authWords("en").stepScan)).toBe("Step 2 of 3: Scan the code");
    expect(wizardParts.es.stepOf(2, 3, authWords("es").stepScan)).toBe("Paso 2 de 3: Escanee el código");
    // The scan step names the codes step; the last step keeps its own words.
    expect(src).toContain("next(w.next(t.stepCodes))");
    expect(src).toContain("next(t.codesDone, true)");
  });

  it("PLAT-01 PLAT-08 D-174 leaves Back out, because going back would make a new key or show it again", () => {
    expect(src).not.toContain("onBack=");
    expect(src).not.toContain("go={");
    expect(src).toContain("Back from \"Scan the code\"");
    expect(src).toContain("Back from \"Save backup codes\"");
  });

  it("PLAT-01 PLAT-08 D-158 a wrong answer shows at the field and in a page note at the top, never the dark pill", () => {
    expect(src).toContain("<WizardProblems count={error ? 1 : 0} words={w} />");
    expect(src).toContain('{error && <p id="app-code-error" className="text-sm text-error">{error}</p>}');
    expect(src).toContain("<FieldMessage>{error}</FieldMessage>");
    expect(src).not.toContain("notice-pill");
    for (const lang of ["en", "es"] as const) expect(authWords(lang).codeMissing.length).toBeGreaterThan(10);
  });

  it("PLAT-01 PLAT-08 on a phone opens the authenticator app instead of a code it cannot scan, and the key copies at every width", () => {
    // Under sm the QR code is hidden; from sm it fills the card's width, with the key centred under it.
    expect(src).toMatch(/<QrImage [^>]*className="h-auto w-full [^"]*max-sm:hidden"/);
    expect(src).toContain('<div className="flex w-full flex-col gap-1.5 sm:hidden">');
    expect(src).toContain('<a href={uri} className="btn btn-block">');
    expect(src).toContain('<div className="flex flex-col items-center gap-4 text-center">');
    expect(src).toContain('<div className="flex flex-wrap items-center justify-center gap-2">');
    expect(src).toContain("copyKey()");
    for (const lang of ["en", "es"] as const) {
      const t = authWords(lang);
      for (const w of [t.phoneLede, t.addToApp, t.addToAppHint, t.manualKeyPhone, t.copyKey, t.keyCopied]) expect(w.length).toBeGreaterThan(3);
      expect(t.addToApp.split(" ").length).toBeLessThanOrEqual(4);
    }
  });

  it("PLAT-01 PLAT-08 D-174 after the last step says what happened, with the button to go on", () => {
    expect(src).toContain("<WizardDone bare title={t.onTitle} text={t.onText}");
    expect(src).toContain("markUse();\n    window.location.assign(home);");
    for (const lang of ["en", "es"] as const) {
      const t = authWords(lang);
      for (const word of [t.onTitle, t.onText, t.onGo]) expect(word.length).toBeGreaterThan(3);
    }
  });
});
