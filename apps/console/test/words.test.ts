// PLAT-08: decision IDs (D-16, D-32) belong in docs and code comments, never in
// words an operator reads. Reads the console's pages and its words with the
// comments taken out, so a comment may still name the decision it follows.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { consoleWords } from "@tendline/i18n";

const DECISION = /\bD-\d{2,3}\b/;
const root = fileURLToPath(new URL("..", import.meta.url));

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" || e.name.startsWith(".") ? [] : files(path);
    return /\.tsx?$/.test(e.name) ? [path] : [];
  });
}

/** The source without its comments: block, JSX and line comments (a // after a colon is a URL, and stays). */
const withoutComments = (src: string) =>
  src
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** Every string in a words object, functions called with sample values. */
function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (typeof v === "function") return strings((v as (...a: unknown[]) => unknown)(1, 1));
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

describe("console words (PLAT-08)", () => {
  it("PLAT-08 no decision ID in the console's words", () => {
    expect(strings(consoleWords).filter((s) => DECISION.test(s))).toEqual([]);
  });

  it("PLAT-08 no decision ID in the console's pages and components, outside comments", () => {
    const found = ["app", "components", "lib"]
      .flatMap((d) => files(join(root, d)))
      .flatMap((f) =>
        withoutComments(readFileSync(f, "utf8"))
          .split("\n")
          .filter((line) => DECISION.test(line))
          .map((line) => `${f.slice(root.length)}: ${line.trim()}`),
      );
    expect(found).toEqual([]);
  });
});
