import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * PLAT-08: Silica centres a text button with its own display and
 * `align-content: center`. A display utility on the button (`flex`,
 * `lg:inline-flex`, `block`, ...) replaces that display and the label drops to
 * the top, even with `items-center` (page review P05). Hide a button at a width
 * with `max-lg:hidden` or `lg:hidden` and keep its own display; make it wide
 * with `w-full` or `btn-block`, never `block`.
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

/** A display utility, with or without breakpoint or state prefixes (`lg:`, `max-md:`, `@3xl:`). */
const DISPLAY = /(^|\s)([a-z0-9@\-[\]]+:)*(inline-flex|flex|grid|inline-grid|block|inline|inline-block|table|contents)(?=\s|$)/;

/** className values on a Silica button: `<Button ... className="...">`, or any class string that holds `btn`. */
export function buttonClasses(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/<Button\b(?:[^>{]|\{[^}]*\})*?className="([^"]*)"/g)) out.push(m[1]!);
  for (const m of src.matchAll(/<Button\b(?:[^>{]|\{[^}]*\})*?className=\{`([^`]*)`\}/g)) out.push(m[1]!);
  // A class string anywhere (className, a constant, a ternary) that names the btn class. Never across attributes.
  for (const m of src.matchAll(/"([^"\n={}<>]*\bbtn\b[^"\n={}<>]*)"/g)) out.push(m[1]!);
  for (const m of src.matchAll(/className=\{`([^`\n]*\bbtn\b[^`\n]*)`\}/g)) out.push(m[1]!);
  return out;
}

describe("PLAT-08 button labels stay centred", () => {
  const files = [...sources(join(repo, "apps")), ...sources(join(repo, "packages"))];

  it("no button carries a display utility", () => {
    const bad: string[] = [];
    for (const file of files) {
      for (const cls of buttonClasses(readFileSync(file, "utf8"))) {
        // Template parts (`${...}`) are not classes.
        const plain = cls.replace(/\$\{[^}]*\}/g, " ");
        if (DISPLAY.test(plain)) bad.push(`${relative(repo, file)}: ${cls}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("finds a display utility with or without items-center", () => {
    const cls = buttonClasses(`<Link className="btn btn-primary hidden items-center lg:inline-flex">x</Link>`);
    expect(cls.some((c) => DISPLAY.test(c))).toBe(true);
    expect(DISPLAY.test("btn max-lg:hidden w-full")).toBe(false);
  });
});
