import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { scan } from "../src/no-slop.mjs";

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), "no-slop-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const ruleIds = (root) => [...new Set(scan(root).map((f) => f.rule))].sort();

describe("no-slop (docs/07-standards/do-not-do.md)", () => {
  it("flags visual, copy, data and code tells in an app", () => {
    const root = repo({
      "apps/staff/src/Hero.tsx": [
        'export function Hero(props: any) {',
        '  return <div className="bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl shadow-lg">',
        '    <span className="uppercase tracking-widest">Overview</span>',
        '    <h1>Elevate your care workflow</h1>',
        '    <button>Get started</button>',
        '    <p>Jane Doe</p>',
        '  </div>;',
        '}',
      ].join("\n"),
    });
    expect(ruleIds(root)).toEqual(
      ["ai-palette", "any", "card-kit", "eyebrow", "gradient", "placeholder-people", "slop-words", "vague-ui-copy"].sort(),
    );
    rmSync(root, { recursive: true });
  });

  it("flags hand-made components that Silica already has", () => {
    const root = repo({
      "apps/staff/app/list.tsx": [
        'const th = "px-4 py-3 text-xs";',
        '<table className="w-full">',
        '<span className="rounded-full px-2.5 py-0.5">Active</span>',
        '<div className="rounded-box border border-base-300">',
        '<nav aria-label="Breadcrumb">',
        '<Alert color="warning">Two plans end soon</Alert>',
        '<h2 className="text-lg font-semibold">Credentials</h2>',
      ].join("\n"),
    });
    expect(ruleIds(root)).toEqual(["hand-made-alert", "hand-made-chip", "hand-made-nav", "hand-made-surface", "hand-made-table", "heading-override"]);
    rmSync(root, { recursive: true });
  });

  it("flags a fixed list or its words typed into one file", () => {
    const root = repo({
      "apps/staff/app/dialogs.tsx": [
        'const LANGUAGES = ["English", "Spanish", "Hmong"];',
        'const ROLES: StaffRole[] = ["owner", "billing"];',
        'export const UNIT: Record<ServiceUnit, string> = { hour: "Hour" };',
        'const INVOICE_CHOICES = { ebilling: "DDS eBilling", paper: "Paper invoice" };',
      ].join("\n"),
      "packages/contracts/src/index.ts": 'export const STAFF_ROLES = ["owner", "billing"] as const;\n',
      "packages/i18n/src/terms.ts": 'const unit: Record<ServiceUnit, string> = { hour: "Hour" };\n',
    });
    expect(ruleIds(root)).toEqual(["local-label-map", "local-value-list"]);
    expect(scan(root).filter((f) => f.rule === "local-value-list")).toHaveLength(2);
    rmSync(root, { recursive: true });
  });

  it("does not treat a button's type attribute as copy", () => {
    const root = repo({
      "apps/staff/app/form.tsx": `<button type="submit">Add Regional Center</button>\n<input type='submit' />\n`,
    });
    expect(scan(root)).toEqual([]);
    rmSync(root, { recursive: true });
  });

  it("does not treat identifiers as copy", () => {
    const root = repo({ "packages/domain/src/retry.ts": "export const robustRetry = (n: number) => n + 1;\n" });
    expect(scan(root)).toEqual([]);
    rmSync(root, { recursive: true });
  });

  it("flags swallowed errors, stubs and TODOs without an issue", () => {
    const root = repo({
      "packages/domain/src/visits.ts": [
        "export function load() {",
        "  try { return read(); } catch (e) { console.warn(e); return null; }",
        "}",
        "export function bill() { throw new Error('Not implemented'); }",
        "// TODO tidy this",
        "// TODO(VISIT-07) radius per address",
      ].join("\n"),
    });
    const ids = ruleIds(root);
    expect(ids).toEqual(["stub", "swallowed-error", "todo-no-issue"]);
    expect(scan(root).filter((f) => f.rule === "todo-no-issue")).toHaveLength(1);
    rmSync(root, { recursive: true });
  });

  it("allows raw colours only in token files and tenant config", () => {
    const root = repo({
      "packages/ui/src/tokens/colors.css": ":root { --graphite: #2B2B2E; }\n",
      "tenants/tk/branding.json": '{ "primary": "#223F99" }\n',
      "apps/portal/src/Badge.tsx": 'export const B = () => <span style={{ color: "#3D5AFE" }}>Signed</span>;\n',
    });
    expect(scan(root).map((f) => `${f.file}:${f.rule}`)).toEqual(["apps/portal/src/Badge.tsx:raw-colour"]);
    rmSync(root, { recursive: true });
  });

  it("honours a slop-ok reason on the same or previous line", () => {
    const root = repo({
      "apps/site/src/Mark.tsx": [
        "// slop-ok: logo artwork uses the exact brand hex",
        'export const M = () => <path fill="#3D5AFE" />;',
      ].join("\n"),
    });
    expect(scan(root)).toEqual([]);
    rmSync(root, { recursive: true });
  });

  it("flags vague test names and snapshots only in tests", () => {
    const root = repo({
      "apps/api/test/visits.test.ts": "it('should work', () => { expect(x).toMatchSnapshot(); });\n",
    });
    expect(ruleIds(root)).toEqual(["snapshot", "vague-test-name"]);
    rmSync(root, { recursive: true });
  });
});
