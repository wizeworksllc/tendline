// What the course builder's screens send (LMS-05 to LMS-07), checked.
import {
  COURSE_LIMITS as L,
  LESSON_BLOCK_KINDS,
  type ContentBlock,
  type CourseInput,
  type CourseWordsInput,
  type LessonBody,
  type LessonInput,
  type LessonKind,
  type Localized,
  type QuizQuestion,
} from "@tendline/contracts";
import { asObj, cleanText, parseBlocks } from "./content.ts";
import { UUID } from "./http.ts";
import { Invalid } from "./parse.ts";

const has = (v: unknown): v is string => typeof v === "string" && !!v.trim();

/** English words, and Spanish when there are any. */
function words(raw: unknown, max: number, what: string): Localized {
  const o = asObj(raw);
  return { en: cleanText(o.en, max, what), ...(has(o.es) ? { es: cleanText(o.es, max, `${what} in Spanish`) } : {}) };
}
/** The same, when nothing at all is fine too. Spanish needs the English beside it. */
function maybeWords(raw: unknown, max: number, what: string): Partial<Localized> {
  const o = asObj(raw);
  return has(o.en) || has(o.es) ? words(o, max, what) : {};
}

export function parseCourseInput(raw: unknown): CourseInput {
  const b = asObj(raw);
  const copyOf = b.copyOf ?? null;
  if (copyOf !== null && (typeof copyOf !== "string" || !UUID.test(copyOf))) throw new Invalid("Choose the course to copy");
  return { title: cleanText(b.title, L.name, "The name"), about: has(b.about) ? cleanText(b.about, L.about, "What it is about") : null, copyOf };
}

export function parseCourseWords(raw: unknown): CourseWordsInput {
  const b = asObj(raw);
  return { title: words(b.title, L.name, "The name"), summary: maybeWords(b.summary, L.about, "What it is about") };
}

function parseQuiz(raw: unknown): QuizQuestion[] {
  const list = Array.isArray(raw) ? raw : [];
  if (list.length > L.questions) throw new Invalid(`A lesson has at most ${L.questions} questions`);
  return list.map((x, i): QuizQuestion => {
    const q = asObj(x);
    const where = `Question ${i + 1}`;
    const choices = (Array.isArray(q.choices) ? q.choices : []).map((c, n) => words(c, L.choice, `${where}, choice ${n + 1}`));
    if (choices.length < L.minChoices || choices.length > L.maxChoices) throw new Invalid(`${where} needs ${L.minChoices} to ${L.maxChoices} choices`);
    if (typeof q.answer !== "number" || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= choices.length) throw new Invalid(`${where}: mark the right answer`);
    return { question: words(q.question, L.question, where), choices, answer: q.answer };
  });
}

function pageBlocks(raw: unknown, lang: string): ContentBlock[] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const blocks = parseBlocks(raw, lang);
  if (blocks.some((b) => !(LESSON_BLOCK_KINDS as readonly string[]).includes(b.kind))) throw new Invalid("A lesson holds headings, text, lists, pictures and links");
  return blocks;
}

function parseBody(raw: unknown): LessonBody {
  const b = asObj(raw);
  const en = pageBlocks(b.en, "English");
  const es = pageBlocks(b.es, "Spanish");
  if (es && !en) throw new Invalid("Write the English page first");
  return { ...(en ? { en } : {}), ...(es ? { es } : {}) };
}

export function parseLessonInput(kind: LessonKind, raw: unknown): LessonInput {
  const b = asObj(raw);
  const minutes = b.minutes ?? null;
  if (minutes !== null && (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes > L.minutes)) throw new Invalid(`The minutes must be a whole number from 1 to ${L.minutes}`);
  return {
    title: words(b.title, L.name, "The lesson name"),
    summary: maybeWords(b.summary, L.about, "What it is about"),
    minutes: kind === "document" ? minutes : null,
    body: kind === "page" ? parseBody(b.body) : {},
    quiz: parseQuiz(b.quiz),
  };
}
