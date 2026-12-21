import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Release, ReleaseNote } from "@tendline/contracts";
import { compareVersions, loadReleases, parseNote, unreadCount, websiteReleases, whatsNew } from "../src/index.ts";
import { cut, nextVersion, pullOf } from "../src/cut.ts";
import { NOTES_DIR } from "../src/dir.ts";

const words = { en: { title: "Add a customer", text: "Type the first rates and save." }, es: { title: "Agregue un cliente", text: "Escriba las primeras tarifas y guarde." } };
const raw = (over: Record<string, unknown> = {}) => ({ kind: "new", apps: { staff: { roles: ["billing"], place: "customers" } }, requirements: ["BILL-07"], ...words, ...over });
const wrong = (over: Record<string, unknown>, id = "a-note") => {
  try {
    parseNote(id, raw(over));
    return "";
  } catch (e) {
    return (e as Error).message;
  }
};

describe("REL-17 one note", () => {
  it("REL-17 reads who it is for, the page it opens and both languages", () => {
    expect(parseNote("add-a-customer", raw())).toEqual({
      id: "add-a-customer",
      kind: "new",
      apps: { staff: { roles: ["billing"], place: "customers" } },
      website: false,
      requirements: ["BILL-07"],
      pull: null,
      ...words,
    });
  });

  it("REL-17 says what is wrong, with the file's name", () => {
    expect(wrong({ kind: "added" })).toMatch(/a-note\.json: kind must be one of: new, changed, fixed, internal/);
    expect(wrong({ apps: {} })).toContain("apps must say which app changed");
    expect(wrong({ apps: { staff: { roles: ["manager"] } } })).toContain("apps.staff.roles must list some of");
    expect(wrong({ apps: { staff: { place: "payrol" } } })).toContain("apps.staff.place must be one of");
    // Payroll is in the office app only.
    expect(wrong({ apps: { field: { place: "payroll" } } })).toContain('"payroll" is not a page in that app');
    expect(wrong({ es: undefined })).toContain("es.title is missing");
    expect(wrong({ requirements: [] })).toContain("requirements must list the IDs");
    expect(wrong({ audience: "all" })).toContain("audience is not a field");
    expect(wrong({ en: { title: "x".repeat(71), text: "y" } })).toContain("71 characters; 70 at most");
    expect(wrong({}, "Add Customer")).toContain("name the file in lower case");
  });

  it("REL-17 keeps an internal note, and one only about the console, to operators and English", () => {
    const internal = { kind: "internal", requirements: ["BILL-05"], en: { title: "A test follows the new rules" } };
    expect(parseNote("a-test", internal)).toMatchObject({ kind: "internal", apps: {}, es: null });
    expect(wrong({ kind: "internal" })).toContain("leave apps out");
    expect(wrong({ kind: "internal", apps: undefined })).toContain("leave es out");
    expect(parseNote("a-page", { kind: "new", apps: { console: {} }, requirements: ["TEN-06"], en: words.en }).es).toBeNull();
    expect(wrong({ apps: { console: {} }, es: undefined, website: true })).toContain("website is only for");
  });
});

describe("REL-17 the notes in this repository", () => {
  const { next, released } = loadReleases(NOTES_DIR);
  const all = [...next, ...released.flatMap((r) => r.notes)];

  it("REL-17 are all valid, newest release first, and each change is written once", () => {
    expect(released.length).toBeGreaterThan(0);
    for (const [i, r] of released.slice(1).entries()) expect(compareVersions(released[i]!.version, r.version)).toBeGreaterThan(0);
    expect(new Set(all.map((n) => n.id)).size).toBe(all.length);
    for (const r of released) for (const n of r.notes) expect(n.pull, n.id).toBeGreaterThan(0);
  });

  it("REL-11 never name an agency, a person's address or a security problem", () => {
    const tenants = readdirSync(fileURLToPath(new URL("../../../tenants/", import.meta.url)), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(tenants).toContain("tkinnovators");
    for (const n of all) {
      const text = [n.en.title, n.en.text, n.es?.title, n.es?.text].join(" ");
      expect(text, n.id).not.toMatch(/T&K|innovators|@|vulnerab|security hole|exploit|breach|CVE-/i);
      for (const slug of tenants) expect(text, n.id).not.toMatch(new RegExp(`\\b${slug}\\b`, "i"));
    }
  });
});

const note = (id: string, over: Partial<ReleaseNote>): ReleaseNote => ({ ...parseNote(id, raw()), ...over });
const RELEASES: Release[] = [
  {
    version: "0.2.0",
    date: "2027-01-12",
    notes: [
      note("customers", { website: true }),
      note("time-off", { kind: "changed", apps: { staff: { roles: null, place: "timeOff" }, field: { roles: null, place: "timeOff" } } }),
      note("portal", { apps: { portal: { roles: null, place: null } } }),
      note("console", { apps: { console: { roles: null, place: null } }, es: null }),
      note("inside", { kind: "internal", apps: {}, es: null }),
    ],
  },
  { version: "0.1.0", date: "2027-01-05", notes: [note("undo", { apps: { field: { roles: null, place: "tasks" } } })] },
];
const ids = (r: ReturnType<typeof whatsNew>) => r.map((x) => [x.version, x.unread, x.items.map((i) => `${i.id}${i.forYou ? "" : " (other)"}`)]);

describe("REL-18 what one person sees", () => {
  it("REL-18 the office sees its own changes first, then the other apps', and never what only operators see", () => {
    expect(ids(whatsNew(RELEASES, { app: "staff", roles: ["billing"], read: null, since: "2027-01-01" }))).toEqual([
      ["0.2.0", true, ["customers", "time-off", "portal (other)"]],
      ["0.1.0", false, ["undo (other)"]],
    ]);
    const bcba = whatsNew(RELEASES, { app: "staff", roles: ["bcba"], read: null, since: null })[0]!;
    // Customers is for Billing: a BCBA can read it, but it opens nothing.
    expect(bcba.items.find((i) => i.id === "customers")).toMatchObject({ forYou: false, place: null, app: "staff" });
    expect(bcba.items.find((i) => i.id === "time-off")).toMatchObject({ forYou: true, place: { id: "timeOff", href: "/time-off" } });
  });

  it("REL-18 a consultant sees only the consultant app's changes, and links to its own pages", () => {
    const seen = whatsNew(RELEASES, { app: "field", roles: ["consultant"], read: null, since: null });
    expect(ids(seen)).toEqual([["0.2.0", false, ["time-off"]], ["0.1.0", false, ["undo"]]]);
    expect(seen[1]!.items[0]!.place).toEqual({ id: "tasks", href: "/tasks" });
  });

  it("REL-18 counts what is newer than the last release read", () => {
    const at = (read: string | null, since: string | null) => unreadCount(RELEASES, { app: "field", roles: ["consultant"], read, since });
    expect(at("0.1.0", "2026-12-01")).toEqual({ count: 1, version: "0.2.0" });
    expect(at("0.2.0", "2026-12-01")).toBeNull();
    // Never opened: only releases after the day they were added. Nobody in particular has nothing unread.
    expect(at(null, "2027-01-05")).toEqual({ count: 1, version: "0.2.0" });
    expect(at(null, "2026-12-01")).toEqual({ count: 2, version: "0.2.0" });
    expect(at(null, null)).toBeNull();
  });

  it("REL-18 a release with nothing for this person is never unread", () => {
    expect(unreadCount(RELEASES, { app: "staff", roles: ["crisis"], read: "0.1.0", since: null })).toEqual({ count: 1, version: "0.2.0" });
    expect(unreadCount([RELEASES[1]!], { app: "staff", roles: ["owner"], read: null, since: "2026-01-01" })).toBeNull();
  });

  it("MKT-08 the website shows only notes marked for it, and no release without one", () => {
    expect(websiteReleases(RELEASES).map((r) => [r.version, r.notes.map((n) => n.id)])).toEqual([["0.2.0", ["customers"]]]);
  });
});

describe("REL-17 cutting a release", () => {
  const folder = () => {
    const dir = mkdtempSync(join(tmpdir(), "notes-"));
    mkdirSync(join(dir, "next"));
    writeFileSync(join(dir, "next", "add-a-customer.json"), JSON.stringify(raw()));
    return dir;
  };

  it("REL-17 numbers the waiting notes, with the pull request each came from", () => {
    const dir = folder();
    expect(cut({ dir, step: "minor", date: "2027-01-05", subjectOf: () => "BILL-07: Customers (#355)" })).toEqual({ version: "0.1.0", notes: 1 });
    expect(JSON.parse(readFileSync(join(dir, "0.1.0", "release.json"), "utf8"))).toEqual({ version: "0.1.0", date: "2027-01-05" });
    const { next, released } = loadReleases(dir);
    expect(next).toEqual([]);
    expect(released[0]!.notes[0]).toMatchObject({ id: "add-a-customer", pull: 355 });
    expect(() => cut({ dir, step: "minor", date: "2027-01-06", subjectOf: () => "" })).toThrow(/nothing to release/);
  });

  it("REL-17 counts versions up, and orders 0.10.0 after 0.9.0", () => {
    expect([nextVersion("0.9.4", "minor"), nextVersion("0.9.4", "patch"), nextVersion("0.9.4", "major"), nextVersion(null, "patch")]).toEqual(["0.10.0", "0.9.5", "1.0.0", "0.1.0"]);
    expect(compareVersions("0.10.0", "0.9.0")).toBeGreaterThan(0);
    expect(pullOf("BILL-07: Customers (D-110) (#355)")).toBe(355);
    expect(pullOf("BILL-07: Customers (D-110)")).toBeNull();
  });

  it("REL-17 the command asks which number goes up", () => {
    const run = () => execFileSync(process.execPath, [fileURLToPath(new URL("../src/cut-cli.ts", import.meta.url))], { encoding: "utf8", stdio: "pipe" });
    expect(run).toThrow(/major \| minor \| patch/);
  });
});
