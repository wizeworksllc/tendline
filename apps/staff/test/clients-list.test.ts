import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CLIENT_ATTENTION } from "@tendline/contracts";
import { staffWords, terms } from "@tendline/i18n";
import { unitsOverShort } from "../lib/format";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

describe("clients list (page review S08)", () => {
  it("CLIENT-01 puts the counts on one short line, in English and Spanish", () => {
    const en = staffWords("en").clients.list;
    const es = staffWords("es").clients.list;
    const line = (w: typeof en, n: number[]) => [w.activeCount(n[0]!), ...CLIENT_ATTENTION.map((a, i) => w.attention[a].count(n[i + 1]!))].join(" · ");
    expect(line(en, [49, 3, 9, 8])).toBe("49 active · 3 ending in 30 days · 9 with no open authorization · 8 with no plan");
    expect(line(es, [1, 1, 2, 8])).toBe("1 activa · 1 termina en 30 días · 2 sin autorización abierta · 8 sin plan");
  });

  it("CLIENT-01 CLIENT-02 says each count under the title in its Show pill's words (page review S08)", () => {
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).clients.list;
      for (const a of CLIENT_ATTENTION) {
        expect(w.attention[a].count(8).toLowerCase()).toContain(w.attention[a].pill.toLowerCase());
      }
    }
    // D-131: the number strip and the Show picker come from one list; each number links to its filter.
    const page = read("app/individuals/page.tsx");
    expect(page).toContain("const shows = CLIENT_ATTENTION.map(");
    expect(page).toContain("href: href({ attention: x.key }), current: f.attention === x.key");
    expect(page).toContain("...shows.map((x) => ({ value: x.key, label: x.words.pill, count: x.count }))");
  });

  it("CLIENT-01 D-131 follows the index page standard: filters, not tabs, and a Table and Cards switch", () => {
    const page = read("app/individuals/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).not.toContain("FilterPills");
    expect(page).toContain("<StatStrip");
    expect(page).toContain("<IndexViews");
    expect(page).toContain("<ClientCards");
    const filters = read("app/individuals/filters.tsx");
    // Status first, starting on Active, on the shared index toolbar (with its Clear filters).
    expect(filters).toContain('{ key: "status", label: w.statusTabs, place: "row", start: "active"');
    expect(filters).toContain("<IndexFilters");
    // Photos or initials on every row and card (PLAT-12).
    expect(read("app/individuals/clients-table.tsx")).toContain("<PersonAvatar name={listName(c)} photoId={c.photoId}");
    expect(read("app/individuals/client-cards.tsx")).toContain("<PersonAvatar name={listName(c)} photoId={c.photoId}");
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang);
      expect(w.shared.index.withCount(w.clients.list.activeTitle, 132)).toMatch(/\(132\)$/);
    }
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
    const table = read("app/individuals/clients-table.tsx");
    expect(table).toMatch(/<Table size="sm"/);
    expect(table).toContain("{w.center}");
    expect(table).toContain("next.serviceKind ? words.service[next.serviceKind]");
    expect(table).toContain("<UnitsBar used={next.unitsUsed} authorized={next.unitsAuthorized} unit={next.unit} short />");
  });

  it("CLIENT-01 D-131 keeps the other filters behind one Filters button, with Export on a phone", () => {
    const filters = read("../../packages/ui/src/components/index-filters/index-filters.tsx");
    // A sheet from the bottom on a phone, a panel from the right on a laptop (D-131).
    expect(filters).toContain("<DrawerContent side={side}>");
    expect(read("../../packages/ui/src/use-side.ts")).toContain('setSide(wide.matches ? "right" : "bottom")');
    expect(filters).toContain("sm:hidden");
    expect(filters).toContain("{w.exportList}");
    expect(read("app/individuals/filters.tsx")).toContain("exportHref={exportHref}");
    expect(read("app/individuals/page.tsx")).toContain('className="btn max-sm:hidden"');
  });
});
