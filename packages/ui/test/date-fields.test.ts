import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { dateToDay, dayToDate } from "../src/components/date-field/date-field";

/**
 * PLAT-08: every date is Silica's DateInput or DatePicker, through DateField
 * (docs/07-standards/components.md, Dates). The browser's own date box looks
 * and works differently in each browser and phone.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next" || e.name === "test" || e.name === "e2e") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (/\.tsx?$/.test(e.name)) out.push(path);
  }
  return out;
}

const apps = readdirSync(join(repo, "apps"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);

describe("dates (PLAT-08)", () => {
  it("PLAT-08 no app uses the browser's own date box", () => {
    const found: string[] = [];
    for (const app of apps) {
      for (const path of sources(join(repo, "apps", app))) {
        const text = readFileSync(path, "utf8");
        for (const m of text.matchAll(/type=\{?["'`](date|datetime-local)["'`]\}?/g)) {
          found.push(`${relative(repo, path).replaceAll("\\", "/")}: ${m[0]}`);
        }
      }
    }
    expect(apps).toContain("staff");
    expect(found).toEqual([]);
  });

  it("PLAT-08 the standard names DateField", () => {
    expect(readFileSync(join(repo, "docs/07-standards/components.md"), "utf8")).toContain("DateField");
  });

  it("PLAT-08 a day goes to a local date and back unchanged", () => {
    for (const day of ["2026-01-01", "2026-03-08", "2026-11-01", "2026-12-31", "2028-02-29"]) {
      expect(dateToDay(dayToDate(day))).toBe(day);
    }
    expect(dayToDate("")).toBeNull();
    expect(dayToDate("12/14/2026")).toBeNull();
    expect(dateToDay(null)).toBe("");
  });
});
