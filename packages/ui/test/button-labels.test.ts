import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  aiPackWords,
  appUpdatedWords,
  authWords,
  consoleWords,
  courseBuilderWords,
  crisisFrameWords,
  domainSetupWords,
  fieldWords,
  fileDropWords,
  pausedAgencyWords,
  portalWords,
  submitImpactWords,
  siteWords,
  staffWords,
  type Lang,
} from "@tendline/i18n";

/**
 * PLAT-08 (components.md, "Buttons"): a button label is 1 to 3 words, a verb
 * first. Never a sentence or a question, and never a name or other changing
 * text put inside it. Spanish may take 4 words where English takes 3. Any
 * explanation goes in a muted line beside the button. A busy label ("Checking
 * in…") follows the same count.
 *
 * The test reads every `<Button>` and every element with the `btn` class in
 * the apps and packages/ui, finds the words each one shows (`t.session.checkIn`,
 * a local alias of `t`, or plain text) in the app's word lists, and checks
 * them in English and Spanish. Labels it cannot trace to a word list are left
 * alone. A label that is a function (it takes a name, a count or a time) fails.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "../../..");

const MAX_WORDS: Record<Lang, number> = { en: 3, es: 4 };

/**
 * Labels that break the rule on purpose, each with its reason. Keep it short:
 * fix the label first.
 */
const ALLOW: Record<string, string> = {
  "apps/field/app/visits/[id]/check-in/scanner.tsx w.byHand": "“Check in by hand” is the name of the step, as on its own screen (D-95)",
  "apps/staff/app/settings/import/import-wizard.tsx w.importN": "D-174: the last step of a step-by-step page names what happens, with the count (“Import 42 individuals”)",
};

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next" || e.name === "test" || e.name === "dist") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) sources(path, out);
    else if (e.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

type Words = (lang: Lang) => unknown;
const shared: Record<string, Words> = {
  authWords,
  appUpdatedWords,
  courseBuilderWords,
  fileDropWords,
  pausedAgencyWords,
  aiPackWords,
  submitImpactWords,
  crisisFrameWords,
  domainSetupWords,
  portalWords,
  siteWords,
  fieldWords,
  staffWords,
  consoleWords: () => consoleWords,
};

/** The words `t` stands for in each app. */
function rootFor(file: string): Words | null {
  const parts = relative(repo, file).split(sep);
  if (parts[0] !== "apps") return null;
  return (
    {
      field: fieldWords,
      staff: staffWords,
      portal: portalWords,
      console: () => consoleWords,
      site: siteWords,
      www: siteWords,
    } as Record<string, Words>
  )[parts[1]!] ?? null;
}

/** The text between `<Tag ...>` and its close, for each Silica button in a file. */
function buttons(src: string): string[] {
  const out: string[] = [];
  const open = String.raw`(?:[^>{]|\{(?:[^{}]|\{[^{}]*\})*\})*?`;
  for (const m of src.matchAll(new RegExp(String.raw`<Button\b(${open})>([\s\S]*?)</Button>`, "g"))) {
    if (!m[1]!.trimEnd().endsWith("/")) out.push(m[2]!);
  }
  for (const m of src.matchAll(new RegExp(String.raw`<(a|Link|button)\b(${open})>([\s\S]*?)</\1>`, "g"))) {
    if (/className=(?:"[^"]*\bbtn\b[^"]*"|\{`[^`]*\bbtn\b[^`]*`\})/.test(m[2]!)) out.push(m[3]!);
  }
  for (const m of src.matchAll(/\b(?:confirmLabel|cancelLabel|actionLabel|submitLabel)=\{([^}]*)\}/g)) out.push(`{${m[1]}}`);
  return out;
}

type Ref = { root: Words; path: string[] };

/** `const w = t.checkin.place;` and `const t = portalWords(lang);` in a file. */
function aliases(src: string, root: Words | null): Map<string, Ref> {
  const map = new Map<string, Ref>();
  if (root) map.set("t", { root, path: [] });
  for (const m of src.matchAll(/\bconst (\w+) = (\w+Words)\((?:\w+)?\)/g)) {
    const words = shared[m[2]!];
    if (words) map.set(m[1]!, { root: words, path: [] });
  }
  for (const m of src.matchAll(/\bconst (\w+) = (\w+)((?:\.\w+)+);/g)) {
    const base = map.get(m[2]!);
    if (base) map.set(m[1]!, { root: base.root, path: [...base.path, ...m[3]!.slice(1).split(".")] });
  }
  return map;
}

function lookup(ref: Ref, rest: string[], lang: Lang): unknown {
  let node = ref.root(lang);
  for (const key of [...ref.path, ...rest]) {
    if (node === null || typeof node !== "object" || !(key in node)) return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

function problem(text: string, lang: Lang): string | null {
  const words = text.replace(/…$/, "").trim().split(/\s+/).filter((w) => w && w !== "·");
  if (/[?.]$/.test(text.trim()) && !text.trim().endsWith("…")) return "a sentence or question";
  if (words.length > MAX_WORDS[lang]) return `${words.length} words`;
  return null;
}

const MARK = "Qzqx";

/** What a function label says when every value it is given is the mark; null when it says no text. */
function said(fn: (...a: unknown[]) => unknown): string | null {
  const out = fn(MARK, MARK, MARK);
  return typeof out === "string" ? out : null;
}

type Finding = { file: string; label: string; why: string };

function check(file: string): Finding[] {
  const src = readFileSync(file, "utf8");
  const refs = aliases(src, rootFor(file));
  const found: Finding[] = [];
  const where = relative(repo, file).replaceAll(sep, "/");
  for (const body of buttons(src)) {
    // Words a button shows from a word list: `t.a.b`, `w.c`, and calls `t.a.b(...)`.
    for (const m of body.matchAll(/(?<![\w.$])(\w+)((?:\.\w+)+)/g)) {
      const ref = refs.get(m[1]!);
      if (!ref) continue;
      const rest = m[2]!.slice(1).split(".");
      const label = `${where} ${m[1]}${m[2]}`;
      if (ALLOW[label]) continue;
      for (const lang of ["en", "es"] as const) {
        let value = lookup(ref, rest, lang);
        if (typeof value === "function") {
          // A label that only picks a form ("Check answer" or "Check answers") is fine;
          // one that puts the value it is given into the text is not.
          const text = said(value as (...a: unknown[]) => unknown);
          if (text === null || text.includes(MARK)) {
            found.push({ file: where, label: `${m[1]}${m[2]}`, why: "changing text inside the label" });
            break;
          }
          value = text;
        }
        if (typeof value !== "string") continue;
        const why = problem(value, lang);
        if (why) {
          found.push({ file: where, label: `${m[1]}${m[2]} (${lang}: "${value}")`, why });
          break;
        }
      }
    }
    // Plain text written in the button itself.
    const plain = body
      .replace(/\{(?:[^{}]|\{[^{}]*\})*\}/g, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (plain && /[a-z]/i.test(plain)) {
      const why = problem(plain, "en");
      if (why && !ALLOW[`${where} "${plain}"`]) found.push({ file: where, label: `"${plain}"`, why });
    }
  }
  return found;
}

describe("PLAT-08 button labels are 1 to 3 words", () => {
  const files = [...sources(join(repo, "apps")), ...sources(join(repo, "packages", "ui", "src"))];

  it("finds the buttons it checks", () => {
    const total = files.reduce((n, f) => n + buttons(readFileSync(f, "utf8")).length, 0);
    expect(total).toBeGreaterThan(200);
  });

  it("no button label is a sentence, a question, more than 3 words, or holds changing text", () => {
    const bad = files.flatMap(check).map((x) => `${x.file}: ${x.label}: ${x.why}`);
    expect(bad).toEqual([]);
  });

  it("catches a label like the one that started this test", () => {
    const words = { session: { checkInAt: (p: string) => `Check in at ${p}`, checkIn: "Check in", locating: "Finding your location…" } };
    const root = () => words;
    const ref = { root, path: [] };
    expect(typeof lookup(ref, ["session", "checkInAt"], "en")).toBe("function");
    expect(problem("Check in", "en")).toBeNull();
    expect(problem("Finding your location…", "en")).toBeNull();
    expect(problem("Can’t scan? Check in by hand", "en")).not.toBeNull();
    expect(problem("Sends when you have signal", "en")).toBe("5 words");
    expect(problem("Registrar llegada en el centro", "es")).toBe("5 words");
  });
});
