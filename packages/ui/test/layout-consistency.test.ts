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

/** Each Card's own markup up to its first Table, for cards that hold one (not through a nested Card). */
function cardsWithTables(): { at: string; open: string; head: string }[] {
  const out: { at: string; open: string; head: string }[] = [];
  for (const f of files) {
    for (const m of f.text.matchAll(/<Card(\s[^>]*)?>/g)) {
      const from = (m.index ?? 0) + 5;
      const body = f.text.slice(from, f.text.indexOf("</Card>", from));
      const table = body.search(/<Table[\s>]/);
      const nested = body.search(/<Card[\s>]/);
      if (table < 0 || (nested >= 0 && nested < table)) continue;
      out.push({ at: `${f.path}:${f.text.slice(0, m.index).split("\n").length}`, open: m[0], head: body.slice(0, table) });
    }
  }
  return out;
}

/** The action markup of every page header: PageHeader's actions slot and a record header's own. */
function headerActions(): { at: string; text: string }[] {
  const out: { at: string; text: string }[] = [];
  for (const f of files.filter((x) => /^apps\/(staff|console)\//.test(x.path))) {
    for (const m of f.text.matchAll(/<PageHeader\b[\s\S]*?actions=\{/g)) {
      let depth = 1;
      let i = (m.index ?? 0) + m[0].length;
      for (; i < f.text.length && depth; i++) depth += f.text[i] === "{" ? 1 : f.text[i] === "}" ? -1 : 0;
      out.push({ at: f.path, text: f.text.slice((m.index ?? 0) + m[0].length, i) });
    }
    for (const m of f.text.matchAll(/<header\b[\s\S]*?<\/header>/g)) out.push({ at: f.path, text: m[0].replace(/<h1[\s\S]*?<\/h1>|<p\b[\s\S]*?<\/p>/g, "") });
  }
  return out;
}

describe("layout standard (D-65)", () => {
  it("PLAT-08 the standard is written down and linked", () => {
    const doc = read("docs/07-standards/layout.md");
    for (const part of ["## Page stack", "### Header actions", "## Headings", "## Tables", "## Row actions", "## Status cells", "## Muted text", "## Allowed arbitrary values"]) {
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

  it("PLAT-08 D-135 a page stacks its parts at the page token, gap-page", () => {
    // A record tab (a folder named (record)) sits inside its record's page, which owns the spacing.
    const pages = files.filter((f) => /^apps\/(staff|console|field|portal)\/app\/.*(page|layout|loading)\.tsx$/.test(f.path) && !f.path.includes("/(record)/"));
    const roots = pages.flatMap((f) => {
      const at = f.text.indexOf("return (");
      const root = at < 0 ? null : /^\s*<(?:main|div|article)\b[^>]*?className=\{?["`](?:\$\{PAGE\} )?(?:@container )?flex (?:flex-1 )?(?:max-w-\S+ )?flex-col gap-([a-z0-9.]+)/.exec(f.text.slice(at + 8, at + 400));
      return root ? [{ path: f.path, gap: root[1] }] : [];
    });
    expect(roots.filter((r) => r.gap === "page").length).toBeGreaterThan(60);
    expect(roots.filter((r) => r.gap !== "page").map((r) => `${r.path} gap-${r.gap}`)).toEqual([]);
  });

  it("PLAT-08 a small action button is the plain button: ghost or outline only for an icon-only control with a name", () => {
    const small = hits(/<Button\b[^>]*>/g).filter((h) => /size="sm"/.test(h) && /variant="(ghost|outline)"/.test(h));
    expect(small.filter((h) => !h.includes("aria-label"))).toEqual([]);
  });

  it("PLAT-08 a row's own action at the row end is a small button, never link text", () => {
    const cells = files.flatMap((f) => [...f.text.matchAll(/<td className="[^"]*\btext-end\b[^"]*">([\s\S]*?)<\/td>/g)].map((m) => `${f.path}: ${m[1]}`));
    expect(cells.length).toBeGreaterThan(10);
    expect(cells.filter((c) => /<(Link|a)\b[^>]*className="link\b/.test(c)).map((c) => c.replace(/\s+/g, " ").slice(0, 160))).toEqual([]);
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
    // The visit, check-in and check-out are not among them: there the name is in the page's own heading or under it (VISIT-21, VISIT-22).
    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((h) => !/text-xl font-semibold/.test(h) || /\bmd:text-/.test(h))).toEqual([]);
  });

  it("PLAT-08 report and lesson titles are section headings", () => {
    expect(read("apps/staff/app/reports/report-header.tsx")).toContain("<Heading level={2} size={5}>");
    for (const f of ["apps/staff/app/my-training/[id]/page.tsx", "apps/field/app/training/[id]/page.tsx", "apps/portal/app/training/[id]/page.tsx"]) {
      expect(read(f)).not.toContain("size={4}");
    }
  });

  it("PLAT-08 D-149 every table in a card starts and ends at the card's padding, with nothing to add on the page", () => {
    const css = read("packages/ui/src/tokens/tendline.css");
    expect(css).toContain(".card .table tr {");
    for (const size of ["", "-sm", "-md", "-lg", "-xl", "-2xl", "-3xl"]) {
      expect(css, size).toContain(`.card .table-stack${size} tr > :first-child {`);
      expect(css, size).toContain(`.card .table-stack${size} tr::after {`);
    }
    expect(cardsWithTables().length).toBeGreaterThan(15);
    // The class a page once had to remember.
    expect(hits(/\bcard-table\b/g)).toEqual([]);
    // The foot under the rows shares the edge.
    expect(read("packages/ui/src/components/index-filters/index-parts.tsx")).toContain("sm:[&_[data-pager]]:px-(--card-edge)");
  });

  it("PLAT-08 a page header's actions are real buttons: no bare link text, ghost, outline or red button", () => {
    const headers = headerActions();
    expect(headers.length).toBeGreaterThan(30);
    const bad = headers.filter((h) => /<Button\b[^>]*(variant="(ghost|outline)"|color="error")|<(a|Link)\b[^>]*className="link\b/.test(h.text)).map((h) => h.at);
    expect(bad).toEqual([]);
  });

  it("PLAT-08 rare and destructive header actions wait behind the shared More menu", () => {
    expect(read("packages/ui/package.json")).toContain('"./more-menu"');
    expect(read("apps/staff/app/visits/visit-record.tsx")).toContain("<VisitMoreMenu");
    expect(read("apps/staff/app/visits/visit-record.tsx")).not.toContain("<CancelVisitDialog");
    expect(read("apps/staff/app/individuals/[id]/(record)/layout.tsx")).toContain("<ClientRecordMenu");
  });
});

/**
 * Fixed tables that stay tables on a phone: a grid read across and down, or two
 * or three short columns that fit 360 px. Each names why. Everything else is a
 * list, and a list turns into cards.
 */
const FIXED_TABLES: Record<string, string> = {
  "apps/staff/app/visits/~/week/page.tsx": "the week grid: days across, consultants down",
  "apps/staff/app/settings/users/page.tsx": "the roles grid, shown only from 48rem; the people list above it stacks",
  "apps/staff/app/settings/branding/page.tsx": "the agency's words: standard, English, Spanish",
  "apps/staff/app/settings/mileage/page.tsx": "mileage rates: start date, rate, remove",
  "apps/staff/app/settings/payroll-file/page.tsx": "payroll file columns: one name per row",
  "apps/staff/app/settings/visit-verification/page.tsx": "the checks and their limits, two columns",
  "apps/staff/app/billing/page.tsx": "Regional Centers by month: centers down, months across, shown only from 56rem; narrower is one month as a list (D-107)",
  "apps/staff/app/individuals/client-record.tsx": "the first three plans in the side column: plan and state, two short columns (D-161)",
  "apps/staff/app/reports/home/graphs.tsx": "a graph's numbers as a table: months down, the series across (D-106)",
};

describe("lists on a phone (D-65)", () => {
  const staffAndConsole = (p: string) => /^apps\/(staff|console)\//.test(p);

  it("PLAT-08 the rule is written down", () => {
    const doc = read("docs/07-standards/layout.md");
    expect(doc).toContain("## Lists on a phone");
    expect(doc).toContain("## Number strips");
  });

  it("PLAT-08 every staff and console list turns into cards on a phone (stack at 36rem or wider)", () => {
    const tables = hits(/<Table\b[^>]*>/g, staffAndConsole);
    expect(tables.length).toBeGreaterThan(60);
    const flat = tables.filter((h) => !/\bstack="(xl|2xl|3xl)"/.test(h)).map((h) => h.split(":")[0]!);
    expect([...new Set(flat)].sort()).toEqual(Object.keys(FIXED_TABLES).sort());
  });

  it("PLAT-08 a stacked row's few labels are muted, like the meta line", () => {
    expect(read("packages/ui/src/tokens/tendline.css")).toMatch(/\[data-label\]::before \{\s*font-weight: 400;\s*color: var\(--color-secondary\);/);
  });

  it("PLAT-08 a status badge speaks for itself: its cell takes no label", () => {
    expect(hits(/<td\b[^>]*data-label[^>]*>\s*<StateLabel\b[^>]*\/>\s*<\/td>/g, staffAndConsole)).toEqual([]);
  });

  it("PLAT-08 a number strip is the shared StatStrip, small and side by side on a phone", () => {
    expect(read("packages/ui/package.json")).toContain('"./stat-strip"');
    // D-132: Today's day strip is a StatStrip too; its numbers are links (HomeNumber).
    expect(hits(/<Stats\b/g, staffAndConsole)).toEqual([]);
    expect(hits(/stats-vertical/g, staffAndConsole)).toEqual([]);
  });
});

describe("search on list pages (D-65)", () => {
  /** A list's search box: a search input, or Silica's SearchInput. The search palette and pickers (Combobox) are not list searches. */
  const SEARCH = /type="search"|<SearchInput\b/;
  /** Pickers that choose one record, where the search is the question itself (layout.md): who a crisis call is about. */
  const PICKERS = ["apps/field/app/crisis/pick-client.tsx"];

  it("PLAT-08 the rule is written down, with one shared toolbar row", () => {
    expect(read("docs/07-standards/layout.md")).toContain("## Search on list pages");
    expect(read("packages/ui/package.json")).toContain('"./list-toolbar"');
    // The staff tab row is the same row: StatusTabs puts its children at the end through ListToolbar.
    expect(read("apps/staff/components/status-tabs.tsx")).toContain("<ListToolbar");
  });

  it("PLAT-08 a list's search sits above its card, never inside it", () => {
    const inside: string[] = [];
    for (const f of files.filter((x) => !PICKERS.includes(x.path))) {
      for (const m of f.text.matchAll(/<Card(\s[^>]*)?>/g)) {
        const from = (m.index ?? 0) + 5;
        const body = f.text.slice(from, f.text.indexOf("</Card>", from));
        if (SEARCH.test(body)) inside.push(`${f.path}:${f.text.slice(0, m.index).split("\n").length}`);
      }
    }
    expect(inside).toEqual([]);
  });

  it("PLAT-08 one search width once it shares the row: 18rem (sm:w-72)", () => {
    const off = hits(/\b(sm|md):(w-(56|60|64|80|96)|max-w-(xs|sm|md))\b/g).filter((h) => {
      const f = files.find((x) => x.path === h.split(": ")[0])!;
      return SEARCH.test(f.text) && !/apps\/staff\/components\/sidebar\//.test(f.path);
    });
    expect(off).toEqual([]);
  });
});

describe("D-159: every list page has the same parts", () => {
  const own = (path: string) => !path.startsWith("packages/");
  it("PLAT-08 a page with the search bar has no second toolbar or number strip", () => {
    const bars = new Set(files.filter((f) => own(f.path) && /<IndexFilters[\s>]/.test(f.text)).map((f) => f.path));
    expect(bars.size).toBeGreaterThan(30);
    expect(hits(/<(ListToolbar|IndexNumber|StatusTabs)[\s>]/g, (p) => bars.has(p))).toEqual([]);
  });
  it("PLAT-08 a list with the search bar ends in the foot with its rows and pages", () => {
    const folder = (p: string) => p.slice(0, p.lastIndexOf("/"));
    const lists = files.filter((f) => own(f.path) && /<IndexFilters[\s>]/.test(f.text) && /<Table[\s>]/.test(f.text));
    const foot = /<(ListFoot|ListRows|FoundList|FoundPages)[\s>]/;
    expect(lists.filter((f) => !foot.test(f.text) && !files.some((g) => folder(g.path) === folder(f.path) && foot.test(g.text))).map((f) => f.path)).toEqual([]);
  });
});
