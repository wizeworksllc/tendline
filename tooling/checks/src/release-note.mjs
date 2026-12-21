// REL-17 (D-115): a pull request that changes an app or a package carries a
// release note, so no change reaches people without its words.
//
//   node tooling/checks/src/release-note.mjs <base> <head>   a pull request
//   node tooling/checks/src/release-note.mjs --tag v0.2.0     a release tag
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const NOTES = "packages/releases/notes";

/** Files no person can notice: tests, documents, packaging and the notes themselves. */
const QUIET = [/^packages\/releases\//, /(^|\/)(test|e2e)\//, /\.test\.[a-z]+$/, /\.md$/, /(^|\/)Dockerfile$/, /(^|\/)(package|tsconfig)\.json$/, /(^|\/)(eslint|vitest)\.config\.[a-z]+$/, /(^|\/)next-env\.d\.ts$/];

export const needsNote = (file) => /^(apps|packages)\//.test(file) && !QUIET.some((q) => q.test(file));

/** A note waiting for the next release, or a release being cut. */
export const isNote = (file) => file.startsWith(`${NOTES}/`) && file.endsWith(".json");

export const HELP = `Add ${NOTES}/next/<short-name>.json. For a change people see:

{
  "kind": "new",
  "apps": { "staff": { "roles": ["owner", "operations"], "place": "billing" } },
  "requirements": ["BILL-07"],
  "en": { "title": "Add a customer in one step", "text": "Pick the place, type the first rates and save." },
  "es": { "title": "…", "text": "…" }
}

kind is new, changed or fixed. For a change nobody outside WizeWorks sees:

{ "kind": "internal", "requirements": ["REL-17"], "en": { "title": "What changed, in a few words" } }

All fields: packages/releases/README.md`;

/** changes: [status, file] pairs from git diff --name-status. Null when the pull request is fine. */
export function missingNote(changes) {
  const files = changes.filter(([, file]) => needsNote(file)).map(([, file]) => file);
  if (!files.length || changes.some(([status, file]) => status !== "D" && isNote(file))) return null;
  const more = files.length > 5 ? `\n  and ${files.length - 5} more` : "";
  return `This pull request changes what runs and has no release note (REL-17):\n  ${files.slice(0, 5).join("\n  ")}${more}\n\n${HELP}`;
}

/** What stops a tag: a release with that number, and no notes left waiting. Null when it may go. */
export function tagProblem(tag, root) {
  const version = /^v(\d+\.\d+\.\d+)$/.exec(tag)?.[1];
  if (!version) return `${tag} is not a version tag, such as v0.2.0`;
  const release = join(root, NOTES, version, "release.json");
  if (!existsSync(release) || JSON.parse(readFileSync(release, "utf8")).version !== version) return `${NOTES}/${version} is missing. Run pnpm release:cut, merge that pull request, then tag its commit (REL-17)`;
  const next = join(root, NOTES, "next");
  const waiting = existsSync(next) ? readdirSync(next).filter((f) => f.endsWith(".json")) : [];
  return waiting.length ? `Notes still wait in ${NOTES}/next (${waiting.length}). Tag the commit that cut ${version}, or cut the next release (REL-17)` : null;
}

function main([a, b]) {
  if (a === "--tag") return tagProblem(b ?? "", process.cwd());
  if (!a || !b) return "Give the base and head commits, or --tag and the tag";
  const out = execFileSync("git", ["diff", "--name-status", "--no-renames", a, b], { encoding: "utf8" });
  return missingNote(out.split("\n").filter(Boolean).map((l) => l.split("\t")));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const problem = main(process.argv.slice(2));
  if (problem) {
    process.stderr.write(`${problem}\n`);
    process.exit(1);
  }
}
