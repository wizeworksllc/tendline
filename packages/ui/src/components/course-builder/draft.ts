// LMS-05: a lesson while it is being written, as the form holds it, and what is wrong
// with it before it is sent. The API checks the same rules again.
import {
  COURSE_LIMITS as L,
  CONTENT_LIMITS,
  type CaptionLanguage,
  type ContentBlock,
  type CourseDocLesson,
  type LessonBlockKind,
  type LessonBody,
  type LessonInput,
  type LessonKind,
  type Localized,
  type QuizQuestion,
} from "@tendline/contracts";
import type { CourseBuilderWords } from "@tendline/i18n";

export type Both = Record<CaptionLanguage, string>;

export interface BlockDraft {
  key: number;
  kind: LessonBlockKind;
  /** A heading's or text's words, a list one item a line, a link's words, or what a picture shows. */
  text: string;
  href: string;
  picture: { id: string; width: number; height: number } | null;
}
export interface ChoiceDraft extends Both {
  key: number;
}
export interface QuestionDraft extends Both {
  key: number;
  choices: ChoiceDraft[];
  /** The key of the right choice. */
  right: number;
}
export interface LessonForm {
  title: Both;
  summary: Both;
  minutes: string;
  blocks: Record<CaptionLanguage, BlockDraft[]>;
  questions: QuestionDraft[];
  /** The next key. Kept in the form, so the server and the browser give the same ones. */
  nextKey: number;
}

const both = (t: Partial<Localized>): Both => ({ en: t.en ?? "", es: t.es ?? "" });

function blockDraft(b: ContentBlock, key: number): BlockDraft {
  const one = (kind: LessonBlockKind, text: string): BlockDraft => ({ key, kind, text, href: "", picture: null });
  switch (b.kind) {
    case "list":
      return one("list", b.items.join("\n"));
    case "link":
      return { ...one("link", b.text), href: b.href };
    case "image":
      return { ...one("image", b.alt), picture: { id: b.mediaId, width: b.width, height: b.height } };
    case "heading":
      return one("heading", b.text);
    default:
      return one("text", b.text);
  }
}

export function formOf(lesson: Pick<CourseDocLesson, "kind" | "title" | "summary" | "minutes" | "body" | "quiz">): LessonForm {
  let nextKey = 1;
  const drafts = (blocks: ContentBlock[] | undefined) => (blocks ?? []).map((b) => blockDraft(b, nextKey++));
  const en = drafts(lesson.body.en);
  return {
    title: both(lesson.title),
    summary: both(lesson.summary),
    minutes: lesson.minutes ? String(lesson.minutes) : "",
    blocks: { en: lesson.kind === "page" && !en.length ? [blankBlock("text", nextKey++)] : en, es: drafts(lesson.body.es) },
    questions: lesson.quiz.map((q) => {
      const choices = q.choices.map((c) => ({ key: nextKey++, ...both(c) }));
      return { key: nextKey++, ...both(q.question), choices, right: choices[q.answer]?.key ?? choices[0]!.key };
    }),
    nextKey,
  };
}

export const blankBlock = (kind: LessonBlockKind, key: number, picture: BlockDraft["picture"] = null): BlockDraft => ({ key, kind, text: "", href: "", picture });

/** A new question with two empty choices, the first one right. */
export function withQuestion(form: LessonForm): LessonForm {
  const k = form.nextKey;
  const question: QuestionDraft = { key: k, en: "", es: "", choices: [k + 1, k + 2].map((key) => ({ key, en: "", es: "" })), right: k + 1 };
  return { ...form, questions: [...form.questions, question], nextKey: k + 3 };
}

/** The Spanish page starts in the English one's shape, with the words to write. */
export function withSpanish(form: LessonForm): LessonForm {
  if (form.blocks.es.length) return form;
  const es = form.blocks.en.map((b, n) => ({ ...blankBlock(b.kind, form.nextKey + n, b.picture), href: b.href }));
  return { ...form, blocks: { ...form.blocks, es }, nextKey: form.nextKey + es.length };
}

/** A list with one of its items a place up or down. */
export function moved<T>(list: readonly T[], from: number, by: 1 | -1): T[] {
  const to = from + by;
  if (to < 0 || to >= list.length) return [...list];
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** The words a list block holds, one item a line. */
export const itemsOf = (text: string): string[] => text.split("\n").map((x) => x.trim()).filter(Boolean);

/** A block as it is stored and read. A link's address is left as typed. */
export function blockOf(b: BlockDraft): ContentBlock {
  switch (b.kind) {
    case "list":
      return { kind: "list", items: itemsOf(b.text) };
    case "link":
      return { kind: "link", text: b.text.trim(), href: b.href.trim() };
    case "image":
      return { kind: "image", mediaId: b.picture?.id ?? "", alt: b.text.trim(), width: b.picture?.width ?? 0, height: b.picture?.height ?? 0 };
    default:
      return { kind: b.kind, text: b.text.trim() };
  }
}

/** Nothing has been written in this language yet: it was only opened. */
export const isBlank = (blocks: readonly BlockDraft[]): boolean => blocks.every((b) => !b.text.trim());

const pair = (t: Both): Localized => ({ en: t.en.trim(), ...(t.es.trim() ? { es: t.es.trim() } : {}) });
const maybe = (t: Both): Partial<Localized> => (t.en.trim() || t.es.trim() ? pair(t) : {});

function bodyOf(blocks: LessonForm["blocks"]): LessonBody {
  return {
    ...(isBlank(blocks.en) && !blocks.en.some((b) => b.picture) ? {} : { en: blocks.en.map(blockOf) }),
    ...(isBlank(blocks.es) ? {} : { es: blocks.es.map(blockOf) }),
  };
}

/** What the form sends. */
export function inputOf(form: LessonForm, kind: LessonKind): LessonInput {
  const minutes = form.minutes.trim();
  return {
    title: pair(form.title),
    summary: maybe(form.summary),
    minutes: kind === "document" && minutes ? Number(minutes) : null,
    body: kind === "page" ? bodyOf(form.blocks) : {},
    quiz: form.questions.map((q): QuizQuestion => ({ question: pair(q), choices: q.choices.map(pair), answer: Math.max(0, q.choices.findIndex((c) => c.key === q.right)) })),
  };
}

/** What is wrong, by field ("title.en", "block.4", "choice.9"), and the language tab each is on. */
export type Problems = Record<string, { lang: CaptionLanguage; text: string }>;

const WEB = /^https?:\/\/\S+\.\S+$/i;

function blockProblem(b: BlockDraft, t: CourseBuilderWords["lesson"]): string | null {
  if (b.kind === "image") return b.text.trim() ? null : t.needAlt;
  if (b.kind === "link") return b.text.trim() && WEB.test(b.href.trim()) ? null : t.needLink;
  return b.text.trim() ? null : t.needBlock;
}

function pageProblems(blocks: LessonForm["blocks"], t: CourseBuilderWords["lesson"], out: Problems): void {
  const spanish = !isBlank(blocks.es);
  // One empty text is how a page starts, not something wrong with it, until Spanish leans on it.
  if (spanish || !isBlank(blocks.en) || blocks.en.length > 1 || blocks.en.some((b) => b.picture)) {
    for (const b of blocks.en) {
      const text = blockProblem(b, t);
      if (text) out[`block.${b.key}`] = { lang: "en", text };
    }
  }
  if (!spanish) return;
  for (const b of blocks.es) {
    const text = blockProblem(b, t);
    if (text) out[`block.${b.key}`] = { lang: "es", text };
  }
}

export function problemsOf(form: LessonForm, kind: LessonKind, t: CourseBuilderWords["lesson"]): Problems {
  const out: Problems = {};
  if (!form.title.en.trim()) out["title.en"] = { lang: "en", text: t.needName };
  if (form.summary.es.trim() && !form.summary.en.trim()) out["summary.es"] = { lang: "es", text: t.spanishFirst };
  const minutes = form.minutes.trim();
  if (kind === "document" && minutes && !(/^\d+$/.test(minutes) && Number(minutes) >= 1 && Number(minutes) <= L.minutes)) out.minutes = { lang: "en", text: t.needMinutes(L.minutes) };
  if (kind === "page") pageProblems(form.blocks, t, out);
  for (const q of form.questions) {
    if (!q.en.trim()) out[`question.${q.key}`] = { lang: "en", text: t.needQuestion };
    for (const c of q.choices) if (!c.en.trim()) out[`choice.${c.key}`] = { lang: "en", text: t.needChoice };
  }
  return out;
}

/** Whether every word is in Spanish too, for the "Not written" badge. */
export function spanishWritten(form: LessonForm, kind: LessonKind): boolean {
  return (
    !!form.title.es.trim() &&
    (!form.summary.en.trim() || !!form.summary.es.trim()) &&
    (kind !== "page" || (form.blocks.es.length > 0 && form.blocks.es.every((b) => !!b.text.trim()))) &&
    form.questions.every((q) => !!q.es.trim() && q.choices.every((c) => !!c.es.trim()))
  );
}

/** How long a block's words may be. */
export const maxOf = (kind: LessonBlockKind): number => (kind === "heading" ? CONTENT_LIMITS.title : kind === "image" || kind === "link" ? CONTENT_LIMITS.alt : CONTENT_LIMITS.text);
