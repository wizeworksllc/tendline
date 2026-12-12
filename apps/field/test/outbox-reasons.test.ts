import { describe, expect, it } from "vitest";
import { fieldWords } from "@tendline/i18n";
import { NO_REASON, whyRefused } from "@/lib/outbox";

const en = fieldWords("en").outbox;
const es = fieldWords("es").outbox;

describe("VISIT-11 why the office refused an item", () => {
  it("VISIT-11 says the sync's own reasons in the reader's language", () => {
    const e = { refused: "It is more than 7 days old. Tell the office what happened", refusedCode: "TOO_OLD" };
    expect(whyRefused(e, "es", es)).toBe(es.refusedFor.TOO_OLD);
    expect(whyRefused(e, "en", en)).toBe(en.refusedFor.TOO_OLD);
  });

  it("VISIT-11 keeps the office's words for an English reader and a plain Spanish line otherwise", () => {
    const e = { refused: "This visit was approved already", refusedCode: "VALIDATION" };
    expect(whyRefused(e, "en", en)).toBe("This visit was approved already");
    expect(whyRefused(e, "es", es)).toBe(es.refusedOther);
  });

  it("VISIT-11 reads entries refused before the code was kept", () => {
    expect(whyRefused({ refused: NO_REASON }, "es", es)).toBe(es.noReason);
    expect(whyRefused({ refused: "Its time is after the phone's time now" }, "es", es)).toBe(es.refusedOther);
    expect(whyRefused({ refused: null }, "es", es)).toBeNull();
  });
});
