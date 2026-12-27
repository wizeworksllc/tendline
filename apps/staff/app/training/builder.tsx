"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CourseEditor, CoursePreview, CourseView, Localized } from "@tendline/contracts";
import { courseBuilderWords, localize, type Lang } from "@tendline/i18n";
import { CourseBuild, CourseList, CourseMenu, CoursePreviewPage, LessonEditor, NewCourse, PublishButton, RestoreButton, type BuilderApp, type CourseListRow } from "@tendline/ui/course-builder";
import { useWords } from "@/components/lang";
import { listParts } from "@/components/list-parts";
import {
  addLesson,
  createCourse,
  discardChanges,
  lookAhead,
  moveLesson,
  publishCourse,
  removeLesson,
  restoreCourse,
  retireCourse,
  saveLesson,
  saveWords,
} from "./builder-actions";

const actions = {
  create: createCourse,
  add: addLesson,
  move: moveLesson,
  remove: removeLesson,
  words: saveWords,
  save: saveLesson,
  look: lookAhead,
  publish: publishCourse,
  discard: discardChanges,
  retire: retireCourse,
  restore: restoreCourse,
};

/** The shared course builder, with this app's link, router and steps. */
function useBuilder(): BuilderApp {
  const { lang } = useWords();
  const router = useRouter();
  const go = useCallback((href: string) => router.push(href), [router]);
  const refresh = useCallback(() => router.refresh(), [router]);
  return useMemo(() => ({ lang, linkAs: Link, go, refresh, actions }), [lang, go, refresh]);
}

export function Courses(p: { rows: CourseListRow[]; view: CourseView; sort: string | undefined; builds: boolean; none: React.ReactNode }) {
  const { lang } = useWords();
  return <CourseList {...p} parts={listParts} lang={lang} linkAs={Link} />;
}

export function NewCourseButton({ courses }: { courses: { id: string; title: Localized }[] }) {
  const app = useBuilder();
  return <NewCourse app={app} text={courseBuilderWords(app.lang).create.text} courses={courses.map((c) => ({ id: c.id, title: localize(c.title, app.lang) }))} />;
}

export function Build({ course }: { course: CourseEditor }) {
  const app = useBuilder();
  return <CourseBuild course={course} app={app} publish={<PublishButton course={course} app={app} />} />;
}

export function Lesson({ course, lessonId }: { course: CourseEditor; lessonId: string }) {
  return <LessonEditor key={lessonId} course={course} lessonId={lessonId} app={useBuilder()} />;
}

export function Preview(p: { course: CoursePreview; shown: Lang; lessonId: string | undefined; closeHref: string }) {
  const { lang, go } = useBuilder();
  return <CoursePreviewPage {...p} lang={lang} linkAs={Link} go={go} />;
}

/** More on a live course's own page. */
export function LiveMenu({ course }: { course: { id: string; title: Localized; status: CourseEditor["status"] } }) {
  // Dropping the saved changes is on the builder, where they can be seen first.
  return <CourseMenu course={{ ...course, changed: false }} app={useBuilder()} />;
}

/** Puts a retired course back on the list. */
export function PutBack({ courseId }: { courseId: string }) {
  return <RestoreButton courseId={courseId} app={useBuilder()} />;
}
