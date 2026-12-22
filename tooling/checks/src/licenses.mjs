// The third-party licence list (MSA section 5.4): WizeWorks lists every
// open-source part and service Tendline uses, and includes nothing whose
// licence would make the owner publish Tendline's own code.
//
//   node tooling/checks/src/licenses.mjs           check: fails on a licence not allowed,
//                                                  or a package missing from the list
//   node tooling/checks/src/licenses.mjs --write   write docs/05-delivery/third-party-licenses.md
//
// The npm packages are the ones the apps load: each app's dependencies, then
// theirs, the same walk as scripts/runtime-deps.mjs. Optional peers are left
// out: Better Auth names Vitest and Next.js names Playwright as optional
// peers, and pnpm links them, but no app loads them. The parts that are
// not npm packages (containers, programs, data, services) are in OTHER_PARTS
// below: change them here when a Dockerfile, image or service changes.
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const DOC = "docs/05-delivery/third-party-licenses.md";

/**
 * Licences that put no duty on Tendline's own code. MPL-2.0 and LGPL cover
 * only their own files, which Tendline uses unchanged. GPL, AGPL, SSPL and
 * anything unknown fail the check: a part under one of them may run only as a
 * separate program, listed by hand in OTHER_PARTS.
 */
export const ALLOWED = new Set([
  "MIT", "MIT-0", "ISC", "0BSD", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "Unlicense", "Zlib",
  "CC0-1.0", "BlueOak-1.0.0", "Python-2.0", "OFL-1.1", "CC-BY-4.0", "MPL-2.0", "LGPL-3.0-or-later",
]);

/** A native build of a package for one operating system: its name changes per machine. */
const NATIVE = /-(win32|darwin|linux|linuxmusl|freebsd|android|wasm32)(-[a-z0-9]+)*$/;

/** True when an SPDX expression is allowed: every part of an AND, one part of an OR. */
export function allowed(expression) {
  const plain = expression.replace(/[()]/g, "").trim();
  if (/\s+OR\s+/.test(plain) && !/\s+AND\s+/.test(plain)) return plain.split(/\s+OR\s+/).some((l) => ALLOWED.has(l));
  return plain.split(/\s+(?:AND|OR)\s+/).every((l) => ALLOWED.has(l));
}

/** Node's own lookup: each ancestor's node_modules, nearest first. */
function find(fromDir, name) {
  for (let d = fromDir; ; d = dirname(d)) {
    if (basename(d) !== "node_modules") {
      const candidate = join(d, "node_modules", name);
      if (existsSync(join(candidate, "package.json"))) return candidate;
    }
    if (dirname(d) === d) return null;
  }
}

/** A package.json licence as one SPDX expression. */
export function licenceOf(pkg) {
  if (typeof pkg.license === "string") return pkg.license;
  if (pkg.license?.type) return pkg.license.type;
  if (Array.isArray(pkg.licenses) && pkg.licenses.length) return pkg.licenses.map((l) => l.type ?? l).join(" OR ");
  return "Unknown";
}

/** Every package an app loads: { name, version, license, homepage, native }. */
export function packages(repo) {
  const found = new Map();
  const seen = new Set();
  const visit = (dir) => {
    const real = realpathSync(dir);
    if (seen.has(real)) return;
    seen.add(real);
    const pkg = JSON.parse(readFileSync(join(real, "package.json"), "utf8"));
    // Tendline's own workspaces are walked, not listed.
    if (real.split(sep).includes("node_modules")) {
      const homepage = pkg.homepage ?? (typeof pkg.repository === "string" ? pkg.repository : pkg.repository?.url ?? "");
      const key = `${pkg.name}@${pkg.version}`;
      found.set(key, { name: pkg.name, version: pkg.version, license: licenceOf(pkg), homepage: homepage.replace(/^git\+/, "").replace(/\.git$/, "").replace(/^(github:)?([\w.-]+\/[\w.-]+)$/, "https://github.com/$2"), native: NATIVE.test(pkg.name) });
    }
    const optionalPeer = pkg.peerDependenciesMeta ?? {};
    const names = [
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.optionalDependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}).filter((n) => !optionalPeer[n]?.optional),
    ];
    for (const name of names) {
      const next = find(real, name);
      if (next) visit(next);
    }
  };
  for (const app of readdirSync(join(repo, "apps"))) {
    if (existsSync(join(repo, "apps", app, "package.json"))) visit(join(repo, "apps", app));
  }
  // One row per package; two versions of one package share it.
  const byName = new Map();
  for (const p of found.values()) {
    const had = byName.get(p.name);
    if (!had) byName.set(p.name, { ...p });
    else if (!had.version.split(", ").includes(p.version)) {
      had.version = [had.version, p.version].join(", ");
      if (had.license !== p.license) had.license = `(${had.license}) AND (${p.license})`;
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** What the check finds wrong; an empty list passes. */
export function problems(pkgs, doc) {
  const out = [];
  for (const p of pkgs) if (!allowed(p.license)) out.push(`${p.name}@${p.version} is ${p.license}, which is not allowed (MSA 5.4). Run it as a separate program, or choose another package.`);
  if (doc === null) return [...out, `${DOC} is missing. Run: node tooling/checks/src/licenses.mjs --write`];
  for (const p of pkgs) {
    if (!p.native && !doc.includes(`| ${p.name} |`)) out.push(`${p.name} is not in ${DOC}. Run: node tooling/checks/src/licenses.mjs --write`);
  }
  return out;
}

/**
 * The parts that are not npm packages. Each row: part, where Tendline uses it,
 * version, licence, what the licence asks.
 */
export const OTHER_PARTS = {
  programs: [
    ["Node.js", "Runs every app (image `node:24.16.0-alpine`)", "24.16.0", "MIT", "Nothing more"],
    ["Alpine Linux", "The operating system in every container image", "From the Node.js and Caddy images", "Each package its own, mostly GPL-2.0 and MIT", "Separate programs; Tendline's code is not affected"],
    ["PostgreSQL", "The database (Azure Database for PostgreSQL; `postgres:18` on laptops)", "18", "PostgreSQL License", "Nothing more"],
    ["Caddy", "The edge: HTTPS, routes, agency domains (`deploy/images/caddy`)", "2.11.9", "Apache-2.0", "Nothing more"],
    ["Coraza for Caddy", "The web application firewall inside Caddy (D-30)", "2.6.2", "Apache-2.0", "Nothing more"],
    ["OWASP Core Rule Set", "The firewall's rules", "The set Coraza ships", "Apache-2.0", "Nothing more"],
    ["Valhalla", "Road miles between visits (`ghcr.io/valhalla/valhalla-scripted`)", "3.9.3", "MIT", "Nothing more"],
    ["OpenTelemetry Collector Contrib", "Sends scrubbed traces and metrics on (`otel/opentelemetry-collector-contrib`)", "0.167.0", "Apache-2.0", "Nothing more"],
    ["Nominatim", "Address to map point, production only, not running yet (D-27)", "To be set at production", "GPL-2.0", "Runs as its own program, unchanged. Tendline's code is not affected. Its source is public"],
    ["ffmpeg", "Makes training videos play on every phone, in the worker image (Alpine package, with x264)", "From Alpine", "GPL-2.0-or-later", "Runs as its own program, unchanged. Tendline's code is not affected. Its source is public"],
    ["libvips", "Resizes uploaded pictures, inside sharp's native part", "Bundled with sharp", "LGPL-3.0-or-later", "Used unchanged as a library; it may be swapped for another build"],
    ["Native builds (Next.js SWC and image optimiser, sharp)", "The machine-specific part of each package; names change per operating system", "With each package", "MIT; sharp Apache-2.0 with libvips LGPL-3.0-or-later", "Used unchanged"],
    ["OpenTofu", "Sets up the Azure resources (`deploy/opentofu`); not shipped in the apps", "1.10 or later", "MPL-2.0", "Used unchanged"],
    ["Kubernetes (Azure Kubernetes Service) and Kustomize", "Runs the containers (`deploy/k8s`)", "Azure's", "Apache-2.0", "Nothing more"],
  ],
  data: [
    ["OpenStreetMap data", "Map pictures, Valhalla's roads, Nominatim's addresses", "ODbL-1.0", "The credit \"© OpenStreetMap contributors\" on every map. It is in the code (`OSM_CREDIT` in `@tendline/adapter-map`), and a test fails without it"],
    ["Protomaps basemap", "Production map pictures: one PMTiles file in our storage (D-47)", "Data ODbL-1.0 (from OpenStreetMap); style BSD-3-Clause", "The OpenStreetMap credit above"],
    ["Fonts: DM Sans, DM Mono, Nunito", "Every app, served from the app itself (D-122)", "OFL-1.1", "Keep the licence with the files. Fontsource ships it"],
    ["Can I use (caniuse-lite)", "Browser data inside Next.js", "CC-BY-4.0", "Credit in this list"],
    ["Stock photos", "Agency websites and tendline.app (D-51)", "Each photo its own (CC0, public domain or paid)", "Credits on each site's Photo credits page"],
  ],
  services: [
    ["Microsoft Azure", "Hosting, database, storage, vault, and email (Azure Communication Services)", "T&K, in its own subscription", "Yes, Microsoft's BAA with T&K"],
    ["Text message provider", "Portal sign-in codes and reminders", "T&K chooses it and holds the account (D-123)", "Yes, T&K signs it"],
    ["Cloudflare", "DNS for tendline.app", "Whoever holds the domain", "No: sees no client data"],
    ["WizeLens", "Monitoring. Optional: any OpenTelemetry tool can replace it", "$29 a month, if T&K keeps it", "Gets scrubbed data only; covered by the WizeWorks BAA"],
    ["Google Calendar, Microsoft 365", "Calendar add-on only (CAL, D-86)", "Each person's own account", "No: an event names no client"],
    ["OpenFreeMap", "Map pictures on dev and staging only (made-up data)", "Free", "No: never used with real data"],
  ],
};

const row = (cells) => `| ${cells.map((c) => String(c).replaceAll("|", "\\|")).join(" | ")} |`;

/** The whole list, as Markdown. */
export function render(pkgs) {
  const listed = pkgs.filter((p) => !p.native);
  const counts = new Map();
  for (const p of listed) counts.set(p.license, (counts.get(p.license) ?? 0) + 1);
  return [
    "# Third-party licences",
    "",
    "Every open-source part and outside service Tendline uses, with its licence (MSA section 5.4). None of them makes the owner publish Tendline's own code.",
    "",
    "Made by `node tooling/checks/src/licenses.mjs --write`. Do not edit by hand: change `OTHER_PARTS` in that file, or the packages. The build fails if a package is missing here or has a licence that is not allowed.",
    "",
    "## Licences at a glance",
    "",
    "| Kind | Licences | What it asks of Tendline |",
    "| --- | --- | --- |",
    "| Permissive | MIT, MIT-0, ISC, 0BSD, BSD, Apache-2.0, Unlicense, Zlib, PostgreSQL License | Keep the copyright notices. Nothing more |",
    "| File-level copyleft | MPL-2.0, LGPL-3.0 | Changes to those files only would be shared. Tendline uses them unchanged |",
    "| GPL, separate programs | Nominatim, ffmpeg | Nothing for Tendline's code: each runs as its own program, unchanged |",
    "| Data and fonts | ODbL-1.0, CC-BY-4.0, OFL-1.1 | Credit OpenStreetMap on every map; keep the font licence with the fonts |",
    "",
    "## Programs and containers",
    "",
    "| Part | Where Tendline uses it | Version | Licence | What it asks |",
    "| --- | --- | --- | --- | --- |",
    ...OTHER_PARTS.programs.map(row),
    "",
    "## Data, fonts and pictures",
    "",
    "| Part | Where Tendline uses it | Licence | What it asks |",
    "| --- | --- | --- | --- |",
    ...OTHER_PARTS.data.map(row),
    "",
    "## Outside services",
    "",
    "Not open source. Used over the network.",
    "",
    "| Service | What for | Who pays | Business associate agreement |",
    "| --- | --- | --- | --- |",
    ...OTHER_PARTS.services.map(row),
    "",
    `## Every package (${listed.length})`,
    "",
    "The npm packages the apps run, from each app's own dependencies, as `scripts/runtime-deps.mjs` walks them; optional peers (Vitest, Playwright) are left out. Native builds per operating system are in the programs table.",
    "",
    "| Licence | Packages |",
    "| --- | --- |",
    ...[...counts].sort((a, b) => b[1] - a[1]).map(([l, n]) => row([l, n])),
    "",
    "| Package | Version | Licence | Home page |",
    "| --- | --- | --- | --- |",
    ...listed.map((p) => row([p.name, p.version, p.license, p.homepage])),
    "",
  ].join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const repo = join(fileURLToPath(new URL(".", import.meta.url)), "../../..");
  const pkgs = packages(repo);
  if (process.argv.includes("--write")) {
    writeFileSync(join(repo, DOC), render(pkgs));
    console.log(`Wrote ${DOC}: ${pkgs.filter((p) => !p.native).length} packages.`);
  }
  const doc = existsSync(join(repo, DOC)) ? readFileSync(join(repo, DOC), "utf8") : null;
  const found = problems(pkgs, doc);
  for (const f of found) console.error(f);
  process.exit(found.length ? 1 : 0);
}
