// Persona testing: the real denominator for rating.md, made from the code.
// Every page.tsx under apps/<app>/app is one screen; route groups "(x)" are
// left out of the address. The name is the one docs/07-standards/screens.md
// gives that route, else the route itself.
//
//   node docs/personas/screens.mjs           # prints the rating.md sections
//   node docs/personas/screens.mjs --count   # prints the counts only
//
// Run it after any change that adds or removes a screen, and diff the result
// against rating.md.
import process from "node:process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, relative, sep } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const APPS = [
  ["staff", "Staff web app (app.<agency>)"],
  ["field", "Consultant app (field.<agency>)"],
  ["portal", "Family and facility portal (portal.<agency>)"],
  ["site", "Agency public website (<agency>)"],
  ["console", "Operator console (console.)"],
  ["www", "Tendline's own site (tendline.)"],
];

function pages(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...pages(p));
    else if (e === "page.tsx") out.push(p);
  }
  return out;
}

// Names from screens.md: "| Screen | `/route` ..." rows, by app section.
const doc = readFileSync(resolve(root, "docs/07-standards/screens.md"), "utf8");
const names = {};
let section = null;
for (const line of doc.split("\n")) {
  const h = line.match(/^## .*\(`apps\/(\w+)`\)/);
  if (h) section = h[1];
  else if (line.startsWith("## ")) section = line.includes("Content") ? "content" : null;
  const row = line.match(/^\| ([^|]+) \| ([^|]+) \|/);
  if (!row || !section) continue;
  let app = section;
  let routes = row[2];
  if (section === "content") {
    const r = line.split("|").map((s) => s.trim());
    app = r[2];
    routes = r[3];
  }
  for (const m of routes.matchAll(/`([^`]+)`/g)) {
    const route = m[1].split("?")[0].replace(/\[[^\]]+\]/g, "[id]").replace(/\/$/, "") || "/";
    names[`${app} ${route}`] ??= row[1].trim();
  }
}

const sections = [];
let total = 0;
for (const [app, title] of APPS) {
  const base = resolve(root, "apps", app, "app");
  const routes = pages(base)
    .map((p) => "/" + relative(base, p).split(sep).slice(0, -1).filter((s) => !/^\(.*\)$/.test(s)).join("/"))
    .map((r) => r.replace(/\/$/, "") || "/")
    .sort();
  total += routes.length;
  const rows = routes.map((r) => `| ${names[`${app} ${r.replace(/\[[^\]]+\]/g, "[id]")}`] ?? r} | \`${r}\` | — | — | | |`);
  sections.push(`### ${title} — ${routes.length} screens\n\n| Screen | Key | Design | Ease | Gap to 10 | Persona |\n| --- | --- | --- | --- | --- | --- |\n${rows.join("\n")}`);
}

if (process.argv.includes("--count")) process.stdout.write(`${total}\n`);
else process.stdout.write(`<!-- ${total} screens -->\n\n${sections.join("\n\n")}\n`);
