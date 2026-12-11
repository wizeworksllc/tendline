// Prints the installed package folders an app needs at run time, one per line,
// relative to the repository root. The API and worker images copy only these
// (apps/api/Dockerfile, apps/worker/Dockerfile).
//
//   node scripts/runtime-deps.mjs apps/api
//
// It follows `dependencies`, `optionalDependencies` that are installed, and
// peers that are required. It skips optional peers: Better Auth lists Next.js,
// React and Vitest as optional peers, and pnpm links them, but the API never
// loads them. A package the app loads that this misses stops the app at
// start-up, so each image is checked by starting it.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";

const root = process.cwd();
const keep = new Set();
const seen = new Set();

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

function visit(dir) {
  const real = realpathSync(dir);
  if (seen.has(real)) return;
  seen.add(real);
  // A package in pnpm's store: keep its whole .pnpm/<id> folder (the package
  // and the links to its own dependencies).
  const parts = relative(root, real).split(sep);
  const store = parts.indexOf(".pnpm");
  if (store >= 0) keep.add(parts.slice(0, store + 2).join("/"));

  const pkg = JSON.parse(readFileSync(join(real, "package.json"), "utf8"));
  const optionalPeer = pkg.peerDependenciesMeta ?? {};
  const names = [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.optionalDependencies ?? {}),
    ...Object.keys(pkg.peerDependencies ?? {}).filter((n) => !optionalPeer[n]?.optional),
  ];
  for (const name of names) {
    const found = find(real, name);
    if (found) visit(found);
  }
}

for (const app of process.argv.slice(2)) visit(join(root, app));
process.stdout.write([...keep].sort().join("\n") + "\n");
