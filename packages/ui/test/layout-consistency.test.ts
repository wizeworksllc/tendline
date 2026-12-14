import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * D-65: one layout standard in staff, field, portal and console
 * (docs/07-standards/layout.md). These are the rules a grep can hold; the rest
 * is checked in page review.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");
const read = (path: string) => readFileSync(join(repo, path), "utf8");

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next" || e.name === "test" || e.name === "e2e") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (e.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

const APPS = ["staff", "field", "portal", "console"];
const files = [...APPS.flatMap((a) => sources(join(repo, "apps", a))), ...sources(join(repo, "packages/ui/src"))].map((p) => ({
  path: relative(repo, p).replaceAll("\\", "/"),
  text: readFileSync(p, "utf8"),
}));

/** Every match of a pattern, as "file: match", so a failure names the place. */
function hits(pattern: RegExp, only: (path: string) => boolean = () => true): string[] {
  const out: string[] = [];
  for (const f of files) {
    if (!only(f.path)) continue;
    for (const m of f.text.matchAll(pattern)) out.push(`${f.path}: ${m[0]}`);
  }
  return out;
}

/** Tables that may be small: beside an open record (Approvals, Referrals), a record's compact side panel, a dialog, the week grid. */
const SMALL_TABLES = [
  "apps/staff/app/approvals/approvals-table.tsx",
  "apps/staff/app/referrals/referrals-table.tsx",
  "apps/staff/app/clients/[id]/authorizations-table.tsx",
  "apps/staff/app/clients/[id]/visits-table.tsx",
  "apps/staff/app/clients/[id]/renewal-panel.tsx",
  "apps/staff/app/settings/holidays/dialogs.tsx",
  "apps/staff/app/settings/regional-centers/dialogs.tsx",
  "apps/staff/app/visits/week/page.tsx",
];

describe("layout standard (D-65)", () => {
  it("PLAT-08 the standard is written down and linked", () => {
    const doc = read("docs/07-standards/layout.md");
    for (const part of ["## Page stack", "## Headings", "## Tables", "## Status cells", "## Muted text", "## Allowed arbitrary values"]) {
      expect(doc).toContain(part);
    }
    expect(read("docs/07-standards/components.md")).toContain("(layout.md)");
    expect(read("docs/06-decisions/decision-log.md")).toMatch(/^\| D-65 \|/m);
  });

  it("PLAT-08 a bare section heading in an app page is the panel size, not a page title", () => {
    const css = read("packages/ui/src/tokens/tendline.css");
    expect(css).toMatch(/\.app-canvas :where\(h2:not\([^)]*\)\) \{\s*font-size: 1\.125rem;/);
    expect(css).toMatch(/\.app-canvas :where\(h3:not\([^)]*\)\) \{\s*font-size: 1rem;/);
  });

  it("PLAT-08 no arbitrary type size; use a step of the scale", () => {
    expect(files.length).toBeGreaterThan(300);
    expect(hits(/\btext-\[[0-9.]+(px|rem|em)\]/g)).toEqual([]);
  });

  it("PLAT-08 muted text is text-secondary, never a faded base-content", () => {
    expect(hits(/\btext-base-content\/[0-9]+\b/g)).toEqual([]);
  });

  it("PLAT-08 tables have no hover prop: a clickable row lights from row-link-host", () => {
    expect(hits(/<Table\b[^>]*\bhover\b[^>]*>/g)).toEqual([]);
  });

  it("PLAT-08 a page table is the default size; small only beside a record, in a panel, a dialog or the week grid", () => {
    expect(hits(/<Table\b[^>]*\bsize=/g, (p) => !SMALL_TABLES.includes(p))).toEqual([]);
  });

  it("PLAT-08 a state is a soft badge: no ghost badge, which reads as bold text beside a soft one", () => {
    expect(hits(/<Badge\b[^>]*variant="ghost"[^>]*>/g)).toEqual([]);
    for (const app of ["staff", "field", "console"]) {
      const label = read(`apps/${app}/components/state-label.tsx`);
      expect(label).toContain('color="neutral" variant="soft"');
    }
  });

  it("PLAT-08 a staff or console page stacks at gap-6", () => {
    const pages = files.filter((f) => /^apps\/(staff|console)\/app\/.*(page|layout|loading)\.tsx$/.test(f.path));
    const roots = pages.flatMap((f) => {
      const at = f.text.indexOf("return (");
      const root = at < 0 ? null : /className="(?:@container )?flex (?:max-w-\S+ )?flex-col gap-([0-9.]+)/.exec(f.text.slice(at, at + 400));
      return root ? [{ path: f.path, gap: root[1] }] : [];
    });
    expect(roots.filter((r) => r.gap === "6").length).toBeGreaterThan(40);
    expect(roots.filter((r) => r.gap === "5").map((r) => r.path)).toEqual([]);
  });
});
