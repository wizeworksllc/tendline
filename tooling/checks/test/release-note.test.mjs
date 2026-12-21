import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { missingNote, needsNote, tagProblem } from "../src/release-note.mjs";

const page = ["M", "apps/staff/app/billing/page.tsx"];

describe("REL-17 a change carries a release note", () => {
  it("REL-17 asks for a note when an app or a package changes, and names the files", () => {
    expect(missingNote([page])).toContain("apps/staff/app/billing/page.tsx");
    expect(missingNote([["A", "packages/db/migrations/0180_x.sql"]])).toContain("packages/releases/notes/next/");
  });

  it("REL-17 accepts a note added or changed in the same pull request, or a release being cut", () => {
    expect(missingNote([page, ["A", "packages/releases/notes/next/add-a-customer.json"]])).toBeNull();
    expect(missingNote([page, ["A", "packages/releases/notes/0.2.0/release.json"]])).toBeNull();
    // Taking a note away is not writing one.
    expect(missingNote([page, ["D", "packages/releases/notes/next/add-a-customer.json"]])).not.toBeNull();
  });

  it("REL-17 leaves tests, documents, packaging and other folders alone", () => {
    for (const file of ["apps/api/test/me.test.ts", "packages/mail/README.md", "apps/www/Dockerfile", "apps/field/package.json", "docs/README.md", "deploy/k8s/base/api/deployment.yaml", "tooling/checks/src/no-slop.mjs", "packages/releases/src/index.ts"]) {
      expect(needsNote(file), file).toBe(false);
    }
  });
});

describe("REL-17 a tag matches a cut release", () => {
  const repo = () => {
    const root = mkdtempSync(join(tmpdir(), "release-note-"));
    mkdirSync(join(root, "packages/releases/notes/next"), { recursive: true });
    mkdirSync(join(root, "packages/releases/notes/0.2.0"));
    writeFileSync(join(root, "packages/releases/notes/0.2.0/release.json"), JSON.stringify({ version: "0.2.0", date: "2027-01-05" }));
    return root;
  };

  it("REL-17 lets a cut version through, and stops one that was never cut", () => {
    const root = repo();
    expect(tagProblem("v0.2.0", root)).toBeNull();
    expect(tagProblem("v0.3.0", root)).toContain("release:cut");
    expect(tagProblem("latest", root)).toContain("not a version tag");
  });

  it("REL-17 stops a tag on a commit with notes still waiting", () => {
    const root = repo();
    writeFileSync(join(root, "packages/releases/notes/next/late.json"), "{}");
    expect(tagProblem("v0.2.0", root)).toContain("Notes still wait");
  });
});
