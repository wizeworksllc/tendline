#!/usr/bin/env node
// no-slop: fails the build on the AI-slop tells listed in
// docs/07-standards/do-not-do.md. Pure Node, no dependencies, so it runs the
// same on any machine and in any CI.
//
// Usage:  node tooling/checks/src/no-slop.mjs [repoRoot] [--json]
// Suppress one line only with a reason on that line or the line above:
//   // slop-ok: <why this is genuinely needed>
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const DOC = "docs/07-standards/do-not-do.md";
const SCAN_DIRS = ["apps", "packages", "tenants"];
const SKIP_DIRS = new Set(["node_modules", "dist", ".next", ".turbo", "coverage", "build", "out", "fixtures"]);
const CODE = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const STYLE = new Set([".css", ".scss"]);
const COPY = new Set([".ts", ".tsx", ".json", ".md", ".mdx", ".html"]);
const MARKUP = new Set([".tsx", ".jsx", ".html", ".css", ".scss"]);

// Brand tokens live here, so raw colour values are allowed only in these paths.
const TOKEN_PATHS = ["packages/ui/src/tokens", "tenants/"];
const isTest = (p) => /(^|\/)(test|tests|__tests__)\/|\.(test|spec)\.[cm]?[jt]sx?$/.test(p);

const rules = [
  // 1. Colour
  { id: "gradient", section: "1. Colour", exts: MARKUP, re: /linear-gradient|radial-gradient|conic-gradient|\bbg-gradient-|\bfrom-[a-z]+-\d{2,3}\b.*\bto-[a-z]+-\d{2,3}\b|\btext-transparent\b.*\bbg-clip-text\b/,
    msg: "No gradients in the product UI. Use a solid brand token." },
  { id: "ai-palette", section: "1. Colour", exts: MARKUP, re: /\b(indigo|violet|purple|fuchsia)-(50|[1-9]00|950)\b|#(6366f1|4f46e5|8b5cf6|7c3aed|a855f7|d97757|f4f1ea)\b/i,
    msg: "Default AI palette (indigo/purple, or the clay/cream editorial look). Use Tendline tokens." },
  { id: "glass-glow", section: "1. Colour", exts: MARKUP, re: /backdrop-blur|backdrop-filter|\bglow\b|drop-shadow-\[|shadow-\[0_0_/,
    msg: "No glass, blur or glow. Flat surfaces with Stone borders." },
  { id: "raw-colour", section: "1. Colour", exts: new Set([".tsx", ".jsx", ".css", ".scss"]), re: /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?![0-9a-f])|rgba?\(\s*\d/i, tokensOnly: true,
    msg: "Hard-coded colour. Use a token from @tendline/ui; tenant colours come from tenant branding." },
  // 2. Typography
  { id: "eyebrow", section: "2. Typography", exts: MARKUP, re: /\buppercase\b[^"'`]*\btracking-(wide|wider|widest)\b|\btracking-(wide|wider|widest)\b[^"'`]*\buppercase\b|text-transform:\s*uppercase[^;]*;[^}]*letter-spacing|letter-spacing[^;]*;[^}]*text-transform:\s*uppercase/,
    msg: "Uppercase tracked eyebrow labels. Let the heading say what the section is." },
  { id: "default-type-scale", section: "2. Typography", exts: MARKUP, re: /\btext-(5xl|6xl|7xl|8xl|9xl)\b/,
    msg: "Tailwind's default display sizes. Use the Tendline type scale (13/14/16/19/23/28/33/40)." },
  // 3. Layout and components
  { id: "card-kit", section: "3. Layout and components", exts: MARKUP, re: /\brounded-(2xl|3xl)\b|\bshadow-(md|lg|xl|2xl)\b/,
    msg: "The rounded-2xl + soft-shadow card kit. Radius by role (8/12/16/full) and no card shadows." },
  { id: "hand-made-table", section: "3. Layout and components", exts: new Set([".tsx", ".jsx"]), re: /<table\b|\bconst (th|td) = ["'`]/,
    msg: "Hand-made table. Use Silica's Table (with stack for narrow screens)." },
  { id: "hand-made-chip", section: "3. Layout and components", exts: MARKUP, re: /\brounded-(full|md)\b[^"'`]*\bpx-\d|\bpx-\d[^"'`]*\brounded-(full|md)\b/,
    msg: "Hand-made chip or pill. Use Silica's Badge, Filter or Tabs." },
  { id: "hand-made-surface", section: "3. Layout and components", exts: MARKUP, re: /\brounded-(box|field)\b[^"'`]*\bborder\b|\bborder\b[^"'`]*\brounded-(box|field)\b|\bborder-dashed\b/,
    msg: "Hand-made box. Use Silica's Card, EmptyState or field components." },
  { id: "hand-made-alert", section: "3. Layout and components", exts: new Set([".tsx", ".jsx"]), skipPath: /^packages\/ui\/src\/components\/page-note\//, re: /<Alert\b/,
    msg: "Hand-made alert. What needs a look goes in the pill (useAlerts), what just happened in a toast (useToast), and safety, mistakes and facts in a PageNote (D-158)." },
  { id: "hand-made-nav", section: "3. Layout and components", exts: new Set([".tsx", ".jsx"]), re: /aria-label="Breadcrumb"|<details\b/,
    msg: "Hand-made breadcrumb or disclosure. Use Silica's Breadcrumb or Collapse." },
  { id: "heading-override", section: "3. Layout and components", exts: new Set([".tsx", ".jsx"]), re: /<h[1-6]\b[^>]*className="[^"]*\b(text-(xs|sm|base|lg|xl|[2-4]xl)|font-(semibold|bold|medium))\b/,
    msg: "Heading restyled by hand. Silica styles h1 to h6; use Heading with visualLevel to change the step." },
  { id: "accent-border-card", section: "3. Layout and components", exts: MARKUP, re: /\bborder-l-(4|8)\b|border-left:\s*[3-9]px/,
    msg: "Coloured left-border accent card. Use a status label in words." },
  { id: "decorative-motion", section: "4. Motion", exts: MARKUP, re: /\banimate-(bounce|pulse|ping)\b|\bduration-(500|700|1000)\b|animation-iteration-count:\s*infinite/,
    msg: "Decorative or slow motion. 100-250 ms, transform/opacity only, only on state change." },
  // 5. Words in the product
  { id: "slop-words", section: "5. Words in the product", exts: COPY, copyOnly: true, re: /\b(elevate[sd]?|empower(s|ing)?|unlock(s|ing)?|seamless(ly)?|robust|leverag(e|es|ing)|streamline[sd]?|supercharge[sd]?|game[- ]changer|next[- ]level|cutting[- ]edge|delve|revolutioni[sz]e|effortless(ly)?)\b/i,
    msg: "Filler verb or adjective. Say what it actually does." },
  { id: "vague-ui-copy", section: "5. Words in the product", exts: COPY, copyOnly: true, re: /\bOops\b|\bUh[- ]oh\b|Something went wrong|(?<!type=)['"`>]\s*(Get started|Learn more|Submit|Click here)\s*['"`<]/i,
    msg: "Vague copy. Errors say what happened and what to do; buttons are verb + object." },
  { id: "not-just", section: "5. Words in the product", exts: COPY, copyOnly: true, re: /\b(it'?s|this is|is) not just\b|\bnot only\b[^.]{0,80}\bbut also\b/i,
    msg: "'Not just X, it's Y' construction. Make one clear claim." },
  { id: "emoji", section: "5. Words in the product", exts: COPY, re: /\p{Extended_Pictographic}/u,
    msg: "Emoji. Use one SVG icon set, or nothing." },
  // 6. Data and content
  { id: "placeholder-people", section: "6. Data and content", exts: COPY, re: /\b(John|Jane) (Doe|Smith)\b|\bSarah Johnson\b|\bMichael Chen\b|\bMaria Garcia\b|\bAcme( Corp| Inc)?\b|\blorem ipsum\b/i,
    msg: "Stock placeholder names or lorem ipsum. Use the seeded synthetic-name list or [COPY NEEDED: ...]." },
  // 7. Code
  { id: "any", section: "7. Code", exts: CODE, re: /:\s*any\b|\bas any\b|<any>|\bas unknown as\b/,
    msg: "Escaping the type system. Fix the type." },
  { id: "suppressions", section: "7. Code", exts: CODE, re: /@ts-ignore|@ts-nocheck|eslint-disable(?!-next-line[^\n]*--\s*\S)/,
    msg: "Suppression. Fix it; if truly unavoidable use eslint-disable-next-line <rule> -- <reason>." },
  { id: "swallowed-error", section: "7. Code", exts: CODE, multiline: true, re: /catch\s*(\([^)]*\))?\s*\{\s*(\/\/[^\n]*\n\s*)*(console\.(warn|error|log)\([^)]*\);?\s*)?(return\s*(null|undefined|\[\]|\{\}|false)?;?\s*)?\}/,
    msg: "Swallowed error. Let it fail, or handle a specific error specifically." },
  { id: "local-value-list", section: "7. Code", exts: CODE, skipTests: true, skipPath: /^packages\/(contracts|i18n)\/|\/dev-seed\//,
    re: /\bconst [A-Z][A-Z0-9_]*(\s*:\s*(readonly\s+)?[A-Za-z]+\[\])?\s*=\s*\[\s*["'`]/,
    msg: "A fixed list typed into one file. Put it once in @tendline/contracts, with its words in @tendline/i18n." },
  { id: "local-label-map", section: "7. Code", exts: CODE, skipTests: true, skipPath: /^packages\/i18n\//,
    re: /:\s*Record<[A-Z]\w*,\s*string>\s*=\s*\{|\bconst [A-Z][A-Z0-9_]*\s*=\s*\{\s*[a-z_0-9"']+:\s*"[A-Z][a-z]/,
    msg: "Words for a fixed list kept in one file. Use terms() from @tendline/i18n." },
  { id: "stub", section: "7. Code", exts: CODE, re: /throw new Error\(\s*['"`](Not implemented|TODO|Unimplemented)/i,
    msg: "Stub merged to main. Ship working slices only." },
  { id: "todo-no-issue", section: "7. Code", exts: CODE, re: /\b(TODO|FIXME|HACK)\b(?!\s*\(\s*(#\d+|[A-Z]+-\d+|https?:))/,
    msg: "TODO without an issue or requirement ID, e.g. TODO(#123) or TODO(VISIT-07)." },
  { id: "console-log", section: "7. Code", exts: CODE, re: /\bconsole\.(log|debug|info)\(/, skipTests: true, skipPath: /(^|\/)(cli\.[cm]?[jt]s|bin\/)/,
    msg: "console.log. Use @tendline/telemetry (no PHI)." },
  { id: "narrating-comment", section: "7. Code", exts: CODE, re: /^\s*\/\/\s*(Loop (through|over)|Iterate (through|over)|Import(ing)? |Define |Initiali[sz]e (the )?variables?|Return (the )?result|Call the function|Check if |Set the |Create a new )/i,
    msg: "Comment narrates the code. Keep only 'why' comments." },
  { id: "utils-hub", section: "7. Code", path: /(^|\/)(utils|helpers|common|misc)\.(ts|tsx|js)$/,
    msg: "Catch-all utils file. Put the helper in the package that owns the domain." },
  // 8. Tests
  { id: "vague-test-name", section: "8. Tests", exts: CODE, testsOnly: true, re: /\b(it|test)\(\s*['"`](should work|works|handles edge cases|renders correctly|test \d*)['"`]/i,
    msg: "Vague test name. Name the requirement and the case, e.g. 'VISIT-07 flags a check-in outside the radius'." },
  { id: "snapshot", section: "8. Tests", exts: CODE, testsOnly: true, re: /\.toMatch(Inline)?Snapshot\(/,
    msg: "Snapshot test. Assert on what the user sees or the data that changes." },
];

function* walk(dir, root) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith(".")) yield* walk(full, root); }
    else if (e.isFile()) yield relative(root, full).split(sep).join("/");
  }
}

// Strings and JSX text only, so identifiers like `robustness` in code don't trip copy rules.
function copySpans(text, ext) {
  if (ext === ".md" || ext === ".mdx" || ext === ".json" || ext === ".html") return null; // whole file is copy
  const spans = [];
  const re = /(["'`])((?:\\.|(?!\1)[^\\\n])*)\1|>([^<>{}\n]+)</g;
  let m;
  while ((m = re.exec(text))) spans.push([m.index, m.index + m[0].length]);
  return spans;
}

const suppressed = (lines, i) => /slop-ok:\s*\S/.test(lines[i] ?? "") || /slop-ok:\s*\S/.test(lines[i - 1] ?? "");

export function scan(root) {
  const findings = [];
  for (const top of SCAN_DIRS) {
    for (const rel of walk(join(root, top), root)) {
      const ext = extname(rel);
      const test = isTest(rel);
      for (const r of rules.filter((r) => r.path && r.path.test(rel))) {
        findings.push({ file: rel, line: 1, rule: r.id, section: r.section, msg: r.msg, text: "" });
      }
      const applicable = rules.filter((r) => r.re && r.exts?.has(ext)
        && !(r.testsOnly && !test) && !(r.skipTests && test)
        && !(r.skipPath && r.skipPath.test(rel))
        && !(r.tokensOnly && TOKEN_PATHS.some((p) => rel.startsWith(p))));
      if (!applicable.length) continue;
      let text;
      try { if (statSync(join(root, rel)).size > 1_000_000) continue; text = readFileSync(join(root, rel), "utf8"); } catch { continue; }
      // Windows line endings would shift every offset below by one a line, and the reported line with it.
      text = text.replace(/\r\n/g, "\n");
      const lines = text.split("\n");
      const starts = []; let pos = 0; for (const l of lines) { starts.push(pos); pos += l.length + 1; }
      const lineOf = (idx) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= idx) lo = mid; else hi = mid - 1; } return lo; };
      const spans = copySpans(text, ext);
      for (const r of applicable) {
        const flags = r.re.flags.includes("g") ? r.re.flags : r.re.flags + "g";
        const re = new RegExp(r.re.source, flags + (r.multiline ? "" : "m"));
        let m;
        while ((m = re.exec(text))) {
          if (m[0].length === 0) { re.lastIndex++; continue; }
          if (r.copyOnly && spans && !spans.some(([a, b]) => m.index >= a && m.index < b)) continue;
          const i = lineOf(m.index);
          if (suppressed(lines, i)) continue;
          findings.push({ file: rel, line: i + 1, rule: r.id, section: r.section, msg: r.msg, text: lines[i].trim().slice(0, 140) });
        }
      }
    }
  }
  return findings;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const args = process.argv.slice(2);
  const root = args.find((a) => !a.startsWith("--")) ?? process.cwd();
  const findings = scan(root);
  if (args.includes("--json")) {
    console.log(JSON.stringify(findings, null, 2));
  } else if (findings.length) {
    for (const f of findings) {
      console.error(`${f.file}:${f.line}  ${f.rule}  ${f.msg}${f.text ? `\n    ${f.text}` : ""}`);
    }
    console.error(`\nno-slop: ${findings.length} finding(s). See ${DOC}. Suppress one line only with "// slop-ok: <reason>".`);
  } else {
    console.log("no-slop: clean");
  }
  process.exit(findings.length ? 1 : 0);
}
