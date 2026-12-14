import { describe, expect, it } from "vitest";
import { CONTENT_AUDIENCES, CONTENT_STAFF_AUDIENCES, type ContentAudience } from "@tendline/contracts";
import { staffWords, terms } from "@tendline/i18n";
import { audienceLine, audienceShort } from "../app/library/lines";
import { fromRuns, toRuns } from "../app/library/bold-text";

const t = staffWords("en");
const names = terms("en");
const short = (a: ContentAudience[], regions: string[] = []) => audienceShort(a, regions, t, names);

describe("audienceShort", () => {
  it("CONTENT-02 says Everyone when every audience is chosen", () => {
    expect(short([...CONTENT_AUDIENCES])).toBe("Everyone");
  });

  it("CONTENT-02 says All staff when every staff role is chosen, then the rest", () => {
    expect(short([...CONTENT_STAFF_AUDIENCES])).toBe("All staff");
    expect(short([...CONTENT_STAFF_AUDIENCES, "family"])).toBe("All staff, Families");
    expect(short([...CONTENT_STAFF_AUDIENCES, "family", "facility"])).toBe("All staff, Families and 1 more");
  });

  it("CONTENT-02 shows two names and how many more", () => {
    expect(short(["consultant", "bcba"])).toBe("BCBAs, Consultants");
    expect(short(["owner", "operations", "billing", "bcba"])).toBe("Owners, Operations and 2 more");
  });

  it("CONTENT-02 shortens regions the same way, and the full line keeps every name", () => {
    expect(short(["consultant"], ["North", "South", "East"])).toBe("Consultants · North and 2 more");
    expect(audienceLine(["consultant", "bcba"], ["North", "South"], names)).toBe("Consultants, BCBAs · North, South");
  });

  it("CONTENT-02 has the same words in Spanish", () => {
    expect(audienceShort([...CONTENT_AUDIENCES], [], staffWords("es"), terms("es"))).toBe("Todos");
    expect(audienceShort(["owner", "operations", "billing"], [], staffWords("es"), terms("es"))).toBe("Dueños, Operaciones y 1 más");
  });
});

describe("bold text", () => {
  it("CONTENT-05 reads stored **bold** as runs and writes them back the same", () => {
    const stored = "Use the **new form** from **January 4**.\nAsk the office.";
    expect(toRuns(stored)).toEqual([
      { text: "Use the ", bold: false },
      { text: "new form", bold: true },
      { text: " from ", bold: false },
      { text: "January 4", bold: true },
      { text: ".\nAsk the office.", bold: false },
    ]);
    expect(fromRuns(toRuns(stored))).toBe(stored);
  });

  it("CONTENT-05 keeps spaces and line breaks outside the bold markers", () => {
    expect(fromRuns([{ text: "Read ", bold: false }, { text: " this now ", bold: true }, { text: "please", bold: false }])).toBe("Read  **this now** please");
    expect(fromRuns([{ text: "one\ntwo", bold: true }])).toBe("**one**\n**two**");
    expect(fromRuns([{ text: "a", bold: true }, { text: "b", bold: true }])).toBe("**ab**");
  });

  it("CONTENT-05 keeps an unpaired ** as typed, the way readers see it", () => {
    expect(fromRuns(toRuns("2 ** 3"))).toBe("2 ** 3");
  });
});
