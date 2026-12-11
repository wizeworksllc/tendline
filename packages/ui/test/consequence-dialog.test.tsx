import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ConsequenceBody, type ConsequenceLine } from "../src/components/consequence-dialog/consequence-dialog";

// components.md: the ConsequenceDialog gets a test for every state the canvas shows.

const lines: ConsequenceLine[] = [
  { tone: "main", result: "The note locks", detail: "You can't change it after you sign." },
  { tone: "resolve", result: "1 check is flagged", detail: "Card not scanned: manual check-in." },
  { tone: "none", result: "Nothing else changes", detail: "The times stay as recorded." },
];

const html = (over: Partial<Parameters<typeof ConsequenceBody>[0]> = {}) =>
  renderToStaticMarkup(<ConsequenceBody lines={lines} error={null} loadingLabel="Working out what changes…" {...over} />);

describe("ConsequenceDialog", () => {
  it("VISIT-09 lists each effect in order, with its result in bold and a dot for its tone", () => {
    const out = html();
    expect(out.match(/data-tone="(\w+)"/g)).toEqual(['data-tone="main"', 'data-tone="resolve"', 'data-tone="none"']);
    expect(out).toContain("<strong");
    expect(out).toContain("rounded-full bg-base-content\"");
    expect(out).toContain("bg-warning");
    expect(out).toContain("bg-base-content/30");
    // The dots are decoration; the words carry the meaning.
    expect(out.match(/aria-hidden="true"/g)).toHaveLength(3);
  });

  it("VISIT-09 ends with what does not change", () => {
    const out = html();
    expect(out.lastIndexOf("data-tone=")).toBe(out.indexOf('data-tone="none"'));
  });

  it("VISIT-09 shows a busy shape and words while the effects load", () => {
    const out = html({ lines: null });
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Working out what changes…");
    expect(out).not.toContain("data-consequences");
  });

  it("VISIT-09 shows why the effects could not be read, with no list", () => {
    const out = html({ lines: null, error: "Check out of the visit before you sign the note" });
    expect(out).toContain('role="alert"');
    expect(out).toContain("Check out of the visit");
    expect(out).not.toContain("aria-busy");
  });

  it("VISIT-09 keeps the list when the action itself fails", () => {
    const out = html({ error: "The note could not be signed" });
    expect(out).toContain("data-consequences");
    expect(out).toContain('role="alert"');
  });
});
