import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords, terms } from "@tendline/i18n";
import { unitsOverShort } from "../lib/format";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

describe("clients list (page review S08)", () => {
  it("CLIENT-01 puts the counts on one short line, in English and Spanish", () => {
    const en = staffWords("en").clients.list;
    const es = staffWords("es").clients.list;
    expect([en.activeCount(49), en.ending(3), en.unauthorized(9), en.intakeCount(8)].join(" · ")).toBe(
      "49 active · 3 ending soon · 9 can't be billed · 8 without a plan",
    );
    expect([es.activeCount(1), es.ending(1), es.unauthorized(2), es.intakeCount(8)].join(" · ")).toBe(
      "1 activo · 1 termina pronto · 2 no se pueden facturar · 8 sin plan",
    );
  });

  it("CLIENT-01 names intake with a short badge (D-62)", () => {
    for (const lang of ["en", "es"] as const) {
      expect(staffWords(lang).clients.list.intakeLabel.split(" ")).toHaveLength(1);
    }
  });

  it("AUTH-03 says an overage in two words in a narrow column", () => {
    expect(unitsOverShort(123, 96, "en")).toBe("27 over");
    expect(unitsOverShort(123, 96, "es")).toBe("27 de más");
    expect(unitsOverShort(90, 96, "en")).toBeNull();
  });

  it("CLIENT-01 uses the short service names a narrow column can hold", () => {
    expect(Object.values(terms("en").service).every((s) => s.split(" ").length === 1)).toBe(true);
  });

  it("CLIENT-01 uses the same compact table as Approvals, with lines that never wrap", () => {
    const table = read("app/clients/clients-table.tsx");
    expect(table).toMatch(/<Table size="sm"/);
    expect(table).toContain("{w.center}");
    expect(table).toContain("next.serviceKind ? words.service[next.serviceKind]");
    expect(table).toContain("<UnitsBar used={next.unitsUsed} authorized={next.unitsAuthorized} unit={next.unit} short />");
  });

  it("CLIENT-01 keeps a phone's filters behind one button, with Export", () => {
    const filters = read("app/clients/filters.tsx");
    expect(filters).toContain("<DrawerContent side=\"bottom\">");
    expect(filters).toContain("sm:hidden");
    expect(filters).toContain("{w.exportList}");
    expect(read("app/clients/page.tsx")).toContain('className="btn max-sm:hidden"');
    // The filter pills are one row everywhere: a phone scrolls it instead of wrapping it into two.
    expect(read("components/filter-pills.tsx")).toContain("<ScrollStrip");
  });
});
