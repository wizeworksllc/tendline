// REL-17: numbers a release, in a pull request, before it is tagged. The images
// are built from the commit on main (REL-02) and can't learn a tag made later,
// so the version has to be in the code.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compareVersions, loadReleases } from "./index.ts";

export const STEPS = ["major", "minor", "patch"] as const; // slop-ok: the parts of a version number, used only by this command
export type Step = (typeof STEPS)[number];

/** The version after the newest one; the first release ever is 0.1.0. */
export function nextVersion(latest: string | null, step: Step): string {
  if (!latest) return "0.1.0";
  const [major, minor, patch] = latest.split(".").map(Number) as [number, number, number];
  if (step === "major") return `${major + 1}.0.0`;
  return step === "minor" ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
}

/** The pull request in a squash merge's subject: "BILL-07: Customers (#355)". */
export function pullOf(subject: string): number | null {
  const found = /\(#(\d+)\)\s*$/.exec(subject);
  return found ? Number(found[1]) : null;
}

export interface CutOptions {
  dir: string;
  step: Step;
  date: string;
  /** The subject of the commit that added a file, or "" when it is not committed. */
  subjectOf: (file: string) => string;
}

/** Moves every waiting note into a new release folder. Returns its version and how many notes went in. */
export function cut({ dir, step, date, subjectOf }: CutOptions): { version: string; notes: number } {
  const { next, released } = loadReleases(dir);
  if (!next.length) throw new Error("No notes wait in notes/next: there is nothing to release");
  const latest = released[0] ?? null;
  const version = nextVersion(latest?.version ?? null, step);
  if (latest && compareVersions(version, latest.version) <= 0) throw new Error(`${version} is not after ${latest.version}`);
  const to = join(dir, version);
  if (existsSync(to)) throw new Error(`notes/${version} is already there`);

  const from = join(dir, "next");
  const files = readdirSync(from).filter((f) => f.endsWith(".json"));
  // Read before anything moves: git knows a note by the path it was added at.
  const pulls = new Map(files.map((f) => [f, pullOf(subjectOf(join(from, f)))]));
  mkdirSync(to);
  for (const f of files) {
    renameSync(join(from, f), join(to, f));
    const pull = pulls.get(f);
    const note = JSON.parse(readFileSync(join(to, f), "utf8")) as Record<string, unknown>;
    if (pull && note.pull === undefined) writeFileSync(join(to, f), `${JSON.stringify({ ...note, pull }, null, 2)}\n`);
  }
  writeFileSync(join(to, "release.json"), `${JSON.stringify({ version, date }, null, 2)}\n`);
  return { version, notes: files.length };
}
