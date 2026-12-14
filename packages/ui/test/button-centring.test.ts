import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * PLAT-08: Silica centres a text button with `display: inline-block` and
 * `align-content: center`. A display utility on the button (`flex`,
 * `lg:inline-flex`, ...) replaces that display and the label drops to the top.
 * Hide a button at a width with `max-lg:hidden` and keep its own display, or
 * pair the display utility with `items-center`.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next" || e.name === "test") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (e.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

const DISPLAY = /(^|\s)([a-z0-9]+:)*(inline-flex|flex|grid|inline-grid|block|inline)(?=\s|$)/;

/** className strings on a Silica button: `<Button ... className="...">` or `className="btn ..."`. */
function buttonClasses(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/<Button\b(?:[^>{]|\{[^}]*\})*?className="([^"]*)"/g)) out.push(m[1]!);
  for (const m of src.matchAll(/className="([^"]*\bbtn\b[^"]*)"/g)) out.push(m[1]!);
  return out;
}

describe("PLAT-08 button labels stay centred", () => {
  const files = [...sources(join(repo, "apps")), ...sources(join(repo, "packages"))];

  it("no button swaps its display without items-center", () => {
    const bad: string[] = [];
    for (const file of files) {
      for (const cls of buttonClasses(readFileSync(file, "utf8"))) {
        if (DISPLAY.test(cls) && !/\bitems-center\b/.test(cls)) bad.push(`${relative(repo, file)}: ${cls}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
