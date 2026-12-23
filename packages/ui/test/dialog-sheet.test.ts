import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * D-131 (components.md, Overlays): under 520 px a dialog is a sheet from the bottom. The rule is in
 * tendline.css and only sets the default, so a dialog's own width class still wins.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");
const css = readFileSync(join(repo, "packages/ui/src/tokens/tendline.css"), "utf8");

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next" || e.name === "test" || e.name === "dist") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (e.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

/** The sheet's block: from its media query to the end of its layer. */
function sheetRule(): { layer: string; body: string } {
  const at = css.indexOf("@media (width < 520px)");
  expect(at, "the sheet rule is in tendline.css").toBeGreaterThan(0);
  const layer = css.lastIndexOf("@layer", at);
  return { layer: css.slice(layer, css.indexOf("{", layer)).trim(), body: css.slice(at, css.indexOf("\n}\n", at)) };
}

describe("dialog sheet (D-131)", () => {
  it("PLAT-08 under 520 px every dialog and confirm sits on the bottom edge, rounded on top only", () => {
    const { body } = sheetRule();
    expect(body).toContain(":root .dialog-popup {");
    expect(body).toMatch(/inset: auto 0 0 0;/);
    expect(body).toMatch(/border-radius: var\(--radius-box\) var\(--radius-box\) 0 0;/);
    expect(body).toMatch(/padding-bottom: calc\(1\.5rem \+ env\(safe-area-inset-bottom\)\);/);
    // It slides up from the bottom rather than scaling in the middle.
    expect(body).toMatch(/\[data-starting-style\], \[data-ending-style\]\) \{\s*transform: translateY\(100%\);/);
  });

  it("PLAT-08 the sheet only sets the default: it is in the components layer and never !important, so a width class wins", () => {
    const { layer, body } = sheetRule();
    expect(layer).toBe("@layer components");
    expect(body).not.toContain("!important");
    // A sheet narrower than the screen (max-w-[460px] on a 500 px screen) sits in the middle.
    expect(body).toContain("margin-inline: auto;");
  });

  it("PLAT-08 every dialog fills the sheet's width: each DialogContent says w-full", () => {
    const files = [...["staff", "field", "portal", "console"].flatMap((a) => sources(join(repo, "apps", a))), ...sources(join(repo, "packages/ui/src"))];
    const missing: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      for (const m of text.matchAll(/<(?:Alert)?DialogContent\b[^>]*>/g)) if (!/\bw-full\b/.test(m[0])) missing.push(`${relative(repo, f)}: ${m[0]}`);
    }
    expect(missing).toEqual([]);
  });

  it("PLAT-08 the consultant app's FormSheet stays a Drawer on a phone, so the rule never reaches it", () => {
    const sheet = readFileSync(join(repo, "apps/field/components/form-sheet.tsx"), "utf8");
    expect(sheet).toContain("const Root = phone ? Drawer : Dialog;");
    expect(readFileSync(join(repo, "apps/field/lib/use-phone.ts"), "utf8")).toContain('"(width < 48rem)"');
  });
});
