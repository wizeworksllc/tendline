import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * D-64: a row with one destination opens on a click anywhere in it. The row's
 * one link is stretched over the row (`row-link` on the link, `row-link-host`
 * on the row), never an onClick on the row.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");
const read = (path: string) => readFileSync(join(repo, path), "utf8");

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next" || e.name === "test") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (e.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}
const apps = sources(join(repo, "apps"));

/** Tables whose rows have one destination, by page. */
const ROWS: [string, string][] = [
  ["APPR-02 approvals queue", "apps/staff/app/approvals/approvals-table.tsx"],
  ["STAFF-01 staff list", "apps/staff/app/staff/staff-table.tsx"],
  ["CLIENT-02 plans list", "apps/staff/app/plans/plans-table.tsx"],
  ["REF-03 referrals list", "apps/staff/app/referrals/referrals-table.tsx"],
  ["CONTENT-01 library", "apps/staff/app/library/page.tsx"],
  ["LMS-01 courses", "packages/ui/src/components/course-builder/course-list.tsx"],
  ["BILL-01 billing centers", "apps/staff/app/billing/page.tsx"],
  ["CLIENT-01 a client's coming visits", "apps/staff/app/individuals/[id]/coming-visits.tsx"],
  ["QA-02 a client's incidents", "apps/staff/app/individuals/[id]/incidents-table.tsx"],
  ["VISIT-17 community partners", "apps/staff/app/community-partners/partners-table.tsx"],
  ["TEN-06 console tenants", "apps/console/app/tenants/page.tsx"],
  ["REL-17 console releases", "apps/console/app/releases/page.tsx"],
  // D-132: every home (the portal's too) opens a panel row through the shared HomeRow.
  ["PORTAL-03 home panel rows", "packages/ui/src/components/home-parts/home-parts.tsx"],
];

/** Tables whose rows have one main destination and other controls on top (D-64, amended). */
const MAIN_ROWS: [string, string][] = [
  ["CLIENT-01 clients list", "apps/staff/app/individuals/clients-table.tsx"],
  ["VISIT-01 visits list", "apps/staff/app/visits/visits-table.tsx"],
  ["DASH-02 overdue notes", "apps/staff/app/visits/~/notes/page.tsx"],
  ["PLAT-07 users", "apps/staff/app/settings/users/page.tsx"],
];

describe("rows with one destination (D-64)", () => {
  it("PLAT-08 the shared CSS defines the row and link classes", () => {
    const css = read("packages/ui/src/tokens/tendline.css");
    expect(css).toMatch(/@utility row-link-host \{[^}]*position: relative/);
    expect(css).toMatch(/@utility row-link \{\s*&::after \{[^}]*position: absolute;[^}]*inset: 0;/);
  });

  it.each(ROWS)("PLAT-08 %s: the row is clickable as a whole", (_page, file) => {
    const src = read(file);
    expect(src).toContain("row-link-host");
    expect(src).toMatch(/className=\{?[`"][^`"]*\brow-link\b(?!-)/);
  });

  it("PLAT-08 the shared CSS lifts a row's other controls above its main link", () => {
    const css = read("packages/ui/src/tokens/tendline.css");
    expect(css).toMatch(/@utility row-link-over \{[^}]*position: relative;[^}]*z-index: 1;/);
  });

  it.each(MAIN_ROWS)("PLAT-08 %s: the main link covers the row, the other controls stay on top", (_page, file) => {
    const src = read(file);
    expect(src).toContain("row-link-host");
    expect(src).toMatch(/className=\{?[`"][^`"]*\brow-link\b(?!-)/);
    expect(src).toMatch(/className=\{?[`"][^`"]*\brow-link-over\b/);
  });

  it("PLAT-08 no row takes an onClick: the link is the control", () => {
    const offenders = apps.filter((f) => /<(tr|ListRow)\b[^>]*\bonClick=/.test(readFileSync(f, "utf8"))).map((f) => relative(repo, f));
    expect(offenders).toEqual([]);
  });

  it("PLAT-08 every stretched link uses the shared class, not its own pseudo-element", () => {
    const offenders = apps
      .filter((f) => !f.includes(join("staff", "app", "notifications")))
      .filter((f) => /after:absolute\s+[\w:@-]*after:inset-0/.test(readFileSync(f, "utf8")))
      .map((f) => relative(repo, f));
    expect(offenders).toEqual([]);
  });
});
