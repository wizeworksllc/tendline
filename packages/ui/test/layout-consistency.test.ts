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

describe("layout standard (D-65)", () => {
  it("PLAT-08 the standard is written down and linked", () => {
    const doc = read("docs/07-standards/layout.md");
    for (const part of ["## Page stack", "## Headings", "## Tables", "## Row actions", "## Status cells", "## Muted text", "## Allowed arbitrary values"]) {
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

  it("PLAT-08 every table is the one compact size, as on Approvals", () => {
    const tables = hits(/<Table\b[^>]*>/g);
    expect(tables.length).toBeGreaterThan(50);
    expect(tables.filter((h) => !h.includes('size="sm"'))).toEqual([]);
  });

  it("PLAT-08 a state is a soft badge: no ghost badge, which reads as bold text beside a soft one", () => {
    expect(hits(/<Badge\b[^>]*variant="ghost"[^>]*>/g)).toEqual([]);
    for (const app of ["staff", "field", "console"]) {
      const label = read(`apps/${app}/components/state-label.tsx`);
      expect(label).toContain('color="neutral" variant="soft"');
    }
  });

  it("PLAT-08 a badge never wraps: no badge may ask for whitespace-normal, and the CSS holds it to one line", () => {
    expect(read("packages/ui/src/tokens/tendline.css")).toMatch(/^\.badge \{\s*white-space: nowrap;/m);
    expect(hits(/<Badge\b[^>]*whitespace-(normal|pre-wrap|break-spaces)[^>]*>/g)).toEqual([]);
    for (const app of ["staff", "console", "www"]) {
      const label = read(`apps/${app}/components/state-label.tsx`);
      expect(label).toContain("whitespace-nowrap");
      expect(label).not.toMatch(/whitespace-normal/);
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

  it("PLAT-08 a small action button is the plain button: ghost or outline only for an icon-only control with a name", () => {
    const small = hits(/<Button\b[^>]*>/g).filter((h) => /size="sm"/.test(h) && /variant="(ghost|outline)"/.test(h));
    expect(small.filter((h) => !h.includes("aria-label"))).toEqual([]);
  });

  it("PLAT-08 staff and console share one PageHeader from @tendline/ui, never a local copy", () => {
    expect(read("packages/ui/package.json")).toContain('"./page-header"');
    expect(files.filter((f) => /^apps\/[^/]+\/.*page-header\.tsx$/.test(f.path)).map((f) => f.path)).toEqual([]);
    expect(hits(/export function PageHeader\b/g).map((h) => h.split(":")[0])).toEqual(["packages/ui/src/components/page-header/page-header.tsx"]);
    expect(hits(/from "@\/components\/page-header"/g)).toEqual([]);
  });

  it("PLAT-08 field and portal cards share one padding: no card sets its own", () => {
    for (const app of ["field", "portal"]) expect(read(`apps/${app}/app/layout.tsx`)).toContain("app-canvas app-compact");
    expect(read("packages/ui/src/tokens/tendline.css")).toMatch(/\.app-compact :where\(\.card-body\) \{\s*padding: 0\.875rem 1rem;/);
    const own = hits(/<CardBody className="[^"]*"/g, (p) => /^apps\/(field|portal)\//.test(p)).filter((h) => /\b(md:)?p[xy]?-(?!0\b|1\b)[0-9.]+\b|\b(md:)?pt-[0-9.]+/.test(h.split(": ")[1] ?? ""));
    expect(own).toEqual([]);
  });

  it("PLAT-08 a client's name heads a field screen at one size", () => {
    const names = hits(/<span className="[^"]*\btext-(lg|xl)\b[^"]*font-semibold[^"]*">\{(clientName\(|e\.label\.client|plan\.client)/g, (p) => p.startsWith("apps/field/"));
    expect(names.length).toBeGreaterThan(5);
    expect(names.filter((h) => !/text-xl font-semibold/.test(h) || /\bmd:text-/.test(h))).toEqual([]);
  });

  it("PLAT-08 report and lesson titles are section headings", () => {
    expect(read("apps/staff/app/reports/report-header.tsx")).toContain("<Heading level={2} size={5}>");
    for (const f of ["apps/staff/app/my-training/[id]/page.tsx", "apps/field/app/training/[id]/page.tsx", "apps/portal/app/training/[id]/page.tsx"]) {
      expect(read(f)).not.toContain("size={4}");
    }
  });
});
