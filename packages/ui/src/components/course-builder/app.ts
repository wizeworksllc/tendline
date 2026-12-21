import type { ElementType } from "react";
import type { CourseEditor, CourseInput, CoursePublishPreview, CourseWordsInput, LessonInput, LessonKind, LessonSaved } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";

/** A server action's answer: what it gives back, or why it was refused. */
export type Done<T> = { ok: true; value: T } | { ok: false; error: string };

/** What the builder asks of the app it is in: its server actions. The office and the console each have their own. */
export interface BuilderActions {
  create: (input: CourseInput) => Promise<Done<{ id: string }>>;
  add: (courseId: string, kind: LessonKind) => Promise<Done<{ id: string }>>;
  move: (courseId: string, lessonId: string, by: 1 | -1) => Promise<string | null>;
  remove: (courseId: string, lessonId: string) => Promise<string | null>;
  words: (courseId: string, input: CourseWordsInput) => Promise<string | null>;
  save: (courseId: string, lessonId: string, input: LessonInput) => Promise<Done<LessonSaved>>;
  /** What publishing would do, and how many people have the course. */
  look: (courseId: string) => Promise<Done<CoursePublishPreview>>;
  publish: (courseId: string) => Promise<string | null>;
  discard: (courseId: string) => Promise<string | null>;
  retire: (courseId: string) => Promise<string | null>;
  restore: (courseId: string) => Promise<string | null>;
}

/** The app around the builder: its language, link and router. */
export interface BuilderApp {
  lang: Lang;
  linkAs: ElementType;
  go: (href: string) => void;
  refresh: () => void;
  actions: BuilderActions;
}

export const courseHref = (courseId: string) => `/training/${courseId}`;
export const editHref = (courseId: string) => `/training/${courseId}/edit`;
export const lessonHref = (courseId: string, lessonId: string) => `/training/${courseId}/edit/lessons/${lessonId}`;
export const previewHref = (courseId: string, lessonId?: string) => `/training/${courseId}/preview${lessonId ? `?lesson=${lessonId}` : ""}`;
export const draftBase = (courseId: string) => `/training/${courseId}/draft`;
