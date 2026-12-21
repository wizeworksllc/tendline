// pnpm release:cut minor   (or patch, or major)
import { execFileSync } from "node:child_process";
import { cut, STEPS, type Step } from "./cut.ts";
import { NOTES_DIR } from "./dir.ts";

const step = process.argv[2] as Step | undefined;
if (!step || !STEPS.includes(step)) {
  process.stderr.write(`Say which number goes up: pnpm release:cut ${STEPS.join(" | ")}\n`);
  process.exit(1);
}
// The release window is on Pacific time (REL-06), so the release's day is too.
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
const subjectOf = (file: string) => execFileSync("git", ["log", "-1", "--diff-filter=A", "--format=%s", "--", file], { cwd: NOTES_DIR, encoding: "utf8" }).trim();
const made = cut({ dir: NOTES_DIR, step, date, subjectOf });
process.stdout.write(`Release ${made.version} has ${made.notes} notes. Open a pull request with this change; once it is merged, tag that commit v${made.version}.\n`);
