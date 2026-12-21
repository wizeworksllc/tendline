// LMS-05, LMS-08 (D-118): the sentences the builder's pages put together, in the
// reader's language. No screens here, so a server page and a test can read them too.
import type { CourseEditor, CourseGap, CoursePublishPreview, EditorLesson } from "@tendline/contracts";
import { courseBuilderWords, localize, type Lang } from "@tendline/i18n";
import type { ConsequenceLine } from "../consequence-dialog/consequence-dialog";

/** "5 min", or "1 h 5 min". */
export function length(minutes: number, lang: Lang): string {
  const unit = (n: number, name: "hour" | "minute") => new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", { style: "unit", unit: name, unitDisplay: "short" }).format(n);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? unit(hours, "hour") : null, rest || !hours ? unit(rest, "minute") : null].filter(Boolean).join(" ");
}

/** "14 minutes", for a sentence. */
export function longLength(minutes: number, lang: Lang): string {
  return minutes >= 60 ? length(minutes, lang) : new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", { style: "unit", unit: "minute", unitDisplay: "long" }).format(minutes);
}

/** "Video, 5 min, 2 questions"; or what it has not got yet. */
export function lessonLine(l: Pick<EditorLesson, "kind" | "length" | "file" | "quiz">, lang: Lang): string {
  const w = courseBuilderWords(lang);
  const missing = l.kind === "page" ? (l.length ? null : w.build.noWords) : l.file ? null : w.build.noFile;
  return [w.kind[l.kind], l.length ? length(l.length, lang) : null, missing, missing ? null : w.build.questions(l.quiz.length)].filter(Boolean).join(", ");
}

export interface GapLine {
  key: string;
  must: boolean;
  title: string;
  text: string | null;
  action: string | null;
  /** The lesson to open; null for the course's own words. */
  lessonId: string | null;
}

/**
 * One line of "Before you publish". `percent` is this tab's own upload, which is ahead of the server's count.
 * `going`: this tab sends it now; an upload nothing sends has stopped (LMS-06).
 */
export function gapLine(gap: CourseGap, lang: Lang, percent = gap.percent, going = true): GapLine {
  const g = courseBuilderWords(lang).gap;
  const n = gap.position ?? 0;
  const line = (title: string, text: string | null, action: string | null): GapLine => ({ key: `${gap.code}.${gap.lessonId ?? ""}`, must: gap.must, title, text, action, lessonId: gap.lessonId });
  switch (gap.code) {
    case "no_lessons":
      return line(g.no_lessons.title, g.no_lessons.text, null);
    case "uploading":
      if (!going) return line(g.uploadStopped.title(n), g.uploadStopped.text(percent ?? 0), g.uploadStopped.action);
      return line(g.uploading.title(n), g.uploading.text(percent ?? 0), g.uploading.action);
    case "no_spanish_name":
      return line(g.no_spanish_name.title, g.no_spanish_name.text, g.no_spanish_name.action);
    case "no_spanish_lessons":
      return line(g.no_spanish_lessons.title(gap.count ?? 1), g.no_spanish_lessons.text, g.no_spanish_lessons.action);
    case "no_name":
    case "file_failed":
    case "no_file":
    case "no_words":
      return line(g[gap.code].title(n), null, g[gap.code].action);
    default:
      return line(g[gap.code].title(n), g[gap.code].text, g[gap.code].action);
  }
}

/** The line under a course's name in the builder. */
export function sizeLine(e: Pick<CourseEditor, "lessons" | "minutes" | "published" | "changed">, lang: Lang): string {
  const w = courseBuilderWords(lang).build;
  return `${w.size(e.lessons.length, longLength(Math.max(1, e.minutes), lang))} ${!e.published ? w.hidden : e.changed ? w.changes : w.same}`;
}

/** What publishing does, for the dialog that asks first (OTrnPublish). */
export function publishLines(p: CoursePublishPreview, lang: Lang): ConsequenceLine[] {
  const w = courseBuilderWords(lang).publish;
  const main = (result: string, detail: string): ConsequenceLine => ({ tone: "main", result, detail });
  if (p.first) return [main(w.firstMain, w.firstMainText), { tone: "none", result: w.nobodyFinished, detail: w.firstNoneText }];
  const lines: ConsequenceLine[] = [];
  if (p.added.length) lines.push(main(w.added(p.added, lang), w.addedText(p.taking)));
  if (p.changed.length) lines.push(main(w.changed(p.changed, lang), w.changedText));
  if (p.removed.length) lines.push(main(w.removed(p.removed, lang), w.removedText));
  if (p.newQuestions.length) lines.push(main(w.questions(p.newQuestions, lang), w.questionsText));
  if (!lines.length) lines.push(main(w.words, w.wordsText));
  lines.push(p.finished ? { tone: "none", result: w.finished(p.finished), detail: w.finishedText } : { tone: "none", result: w.nobodyFinished, detail: w.nobodyFinishedText });
  return lines;
}

/** A lesson's name as the builder shows it: a lesson with none says so. */
export function nameOf(l: Pick<EditorLesson, "title">, lang: Lang): string {
  return l.title.en ? localize({ en: l.title.en, ...(l.title.es ? { es: l.title.es } : {}) }, lang) : courseBuilderWords(lang).untitled;
}

/** Megabytes, whole. */
export const megabytes = (bytes: number, lang: Lang): string => new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", { maximumFractionDigits: bytes < 10 * 1024 * 1024 ? 1 : 0 }).format(bytes / 1024 / 1024);

/** "4 min 38 s". */
export function runTime(seconds: number, lang: Lang): string {
  const unit = (n: number, name: "minute" | "second") => new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", { style: "unit", unit: name, unitDisplay: name === "second" ? "narrow" : "short" }).format(n);
  const whole = Math.round(seconds);
  return [whole >= 60 ? unit(Math.floor(whole / 60), "minute") : null, whole % 60 || whole < 60 ? unit(whole % 60, "second") : null].filter(Boolean).join(" ");
}

/** LMS-06: the day what arrived of a stopped upload is cleared away, as "December 28". */
export const keptUntil = (iso: string, lang: Lang): string => new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { month: "long", day: "numeric" }).format(new Date(iso));
