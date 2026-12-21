import { describe, expect, it } from "vitest";
import { authWords, certificateWords, mailWords, planPdfWords, portalWords, siteWords, whatsNewWords, type Lang } from "../src/index.ts";
import { strings } from "./strings.ts";

// PLAT-02, PORTAL-05, D-40: what families read is in English and Spanish. The
// field app has its own test (VISIT-11); the staff app and the console stay English.
const BOOKS: Record<string, (lang: Lang) => unknown> = {
  portal: portalWords,
  website: siteWords,
  "sign-in": authWords,
  "family emails": mailWords,
  certificates: certificateWords,
  "plan PDFs": planPdfWords,
  "what's new": whatsNewWords,
};

describe("family-facing words (PLAT-02, PORTAL-05)", () => {
  for (const [name, words] of Object.entries(BOOKS)) {
    it(`PLAT-02 PORTAL-05 the ${name} has every word in English and Spanish, none blank`, () => {
      const en = strings(words("en"));
      const es = strings(words("es"));
      expect(es.map(([p]) => p)).toEqual(en.map(([p]) => p));
      expect([...en, ...es].filter(([, s]) => !s.trim())).toEqual([]);
    });

    it(`PLAT-02 PORTAL-05 the ${name} is translated: at most a few words read the same in both languages`, () => {
      const en = new Map(strings(words("en")));
      const same = strings(words("es")).filter(([p, s]) => en.get(p) === s && /[a-z]{4,}/i.test(s));
      expect(same.length).toBeLessThanOrEqual(Math.max(2, en.size * 0.05));
    });
  }
});
