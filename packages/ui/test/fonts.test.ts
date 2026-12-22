import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BUNDLED_FONTS } from "@tendline/contracts";

/**
 * D-122 (MKT-06, NAV-13): every face is a file in the apps. No page asks a
 * font service, so none sees who opens Tendline.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");
const read = (path: string) => readFileSync(join(repo, path), "utf8");
const slug = (family: string) => family.toLowerCase().replaceAll(" ", "-");

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", "dist", "test", "e2e"].includes(e.name)) continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (/\.(tsx?|css|mjs|html)$/.test(e.name)) out.push(path);
  }
  return out;
}

/** The face each agency asked for, from its branding file. */
function agencyFaces(): { tenant: string; family: string }[] {
  const out: { tenant: string; family: string }[] = [];
  for (const e of readdirSync(join(repo, "tenants"), { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith("_")) continue;
    let branding: { theme?: { tokens?: Record<string, string>; fonts?: { sans?: { family?: string } } } };
    try {
      branding = JSON.parse(read(`tenants/${e.name}/branding/branding.json`));
    } catch {
      continue;
    }
    const family = branding.theme?.fonts?.sans?.family;
    if (family) out.push({ tenant: e.name, family });
    const token = branding.theme?.tokens?.["--font-sans"]?.match(/^"([^"]+)"/)?.[1];
    if (token) out.push({ tenant: e.name, family: token });
  }
  return out;
}

describe("MKT-06 NAV-13: fonts are served from the apps (D-122)", () => {
  const fonts = read("packages/ui/src/fonts.ts");

  it("loads every bundled face from a package in the repository", () => {
    for (const family of BUNDLED_FONTS) expect(fonts, family).toContain(`@fontsource/${slug(family)}/`);
  });

  it("bundles every face an agency uses", () => {
    const missing = agencyFaces().filter((f) => !(BUNDLED_FONTS as readonly string[]).includes(f.family));
    expect(missing).toEqual([]);
  });

  it("loads the faces in every app that shows an agency or Tendline", () => {
    for (const app of ["console", "field", "portal", "site", "staff"]) {
      expect(read(`apps/${app}/app/layout.tsx`), app).toContain('import "@tendline/ui/fonts";');
    }
  });

  it("asks no font service for anything", () => {
    const service = /fonts\.(googleapis|gstatic)\.com|use\.typekit\.net|fonts\.bunny\.net/;
    const found = [...sources(join(repo, "apps")), ...sources(join(repo, "packages"))]
      .filter((p) => service.test(readFileSync(p, "utf8")))
      .map((p) => relative(repo, p).replaceAll("\\", "/"));
    expect(found).toEqual([]);
  });
});
