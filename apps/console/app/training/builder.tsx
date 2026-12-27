"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@wizeworks/silicaui-react";
import type { CourseEditor, CoursePreview, CourseView, Localized, PlatformCourseDetail, PlatformCourseReach, TenantRef } from "@tendline/contracts";
import { consoleWords, courseBuilderWords, type Lang } from "@tendline/i18n";
import {
  CourseBuild,
  CourseList,
  CourseMenu,
  CoursePreviewPage,
  LessonEditor,
  NewCourse,
  PublishButton,
  RestoreButton,
  courseHref,
  type BuilderApp,
  type CourseListRow,
} from "@tendline/ui/course-builder";
import { longLength } from "@tendline/ui/course-builder/lines";
import { ConfirmButton } from "@/components/confirm-button";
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
import { sendTo, takeBackFrom } from "./reach-actions";
import { ReachDialog } from "./reach-dialog";

const t = consoleWords.training;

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

/** The shared course builder, in English, with the console's link, router and steps. */
function useBuilder(): BuilderApp {
  const router = useRouter();
  const go = useCallback((href: string) => router.push(href), [router]);
  const refresh = useCallback(() => router.refresh(), [router]);
  return useMemo(() => ({ lang: "en", linkAs: Link, go, refresh, actions }), [go, refresh]);
}

export function Courses(p: { rows: CourseListRow[]; view: CourseView; sort: string | undefined; edits: boolean; none: React.ReactNode }) {
  return <CourseList {...p} parts={listParts} builds lang="en" linkAs={Link} columns={[t.for, t.agencies]} notGiven={t.notSent} />;
}

export function NewCourseButton({ courses }: { courses: { id: string; title: Localized }[] }) {
  return <NewCourse app={useBuilder()} text={courseBuilderWords("en").create.textConsole} courses={courses.map((c) => ({ id: c.id, title: c.title.en }))} />;
}

/** The first time, Publish also asks who gets the course. */
export function Build({ course, reach, agencies }: { course: CourseEditor; reach: PlatformCourseReach; agencies: TenantRef[] }) {
  const app = useBuilder();
  const size = t.size(course.lessons.length, longLength(Math.max(1, course.minutes), "en"));
  return (
    <CourseBuild
      course={course}
      app={app}
      publish={
        <PublishButton
          course={course}
          app={app}
          first={(open, onOpenChange) => (
            <ReachDialog
              open={open}
              onOpenChange={onOpenChange}
              courseId={course.id}
              title={course.title.en}
              description={size}
              reach={reach}
              agencies={agencies}
              publish={() => app.actions.publish(course.id)}
              done={() => app.go(courseHref(course.id))}
            />
          )}
        />
      }
    />
  );
}

export function Lesson({ course, lessonId }: { course: CourseEditor; lessonId: string }) {
  return <LessonEditor key={lessonId} course={course} lessonId={lessonId} app={useBuilder()} />;
}

export function Preview(p: { course: CoursePreview; shown: Lang; lessonId: string | undefined; closeHref: string }) {
  const { go } = useBuilder();
  return <CoursePreviewPage {...p} lang="en" linkAs={Link} go={go} />;
}

/** More on a published course's own page. */
export function LiveMenu({ course }: { course: Pick<PlatformCourseDetail, "id" | "title" | "status"> }) {
  // Dropping the saved changes is on the builder, where they can be seen first.
  return <CourseMenu course={{ ...course, changed: false }} app={useBuilder()} />;
}

/** Puts a retired course back on the list, and back in its agencies. */
export function PutBack({ courseId }: { courseId: string }) {
  return <RestoreButton courseId={courseId} app={useBuilder()} />;
}

/** LMS-11: change which agencies and staff get a published course. */
export function EditReach({ courseId, title, reach, agencies }: { courseId: string; title: string; reach: PlatformCourseReach; agencies: TenantRef[] }) {
  const { refresh } = useBuilder();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" className="max-sm:min-h-11" onClick={() => setOpen(true)}>
        {t.edit}
      </Button>
      <ReachDialog open={open} onOpenChange={setOpen} courseId={courseId} title={title} reach={reach} agencies={agencies} done={refresh} />
    </>
  );
}

/** One agency: send the course to it, or take it back. */
export function AgencyButton({ courseId, agency, sent }: { courseId: string; agency: TenantRef; sent: boolean }) {
  if (!sent) return <SendButton courseId={courseId} agency={agency} />;
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button size="sm" className="max-sm:min-h-11" onClick={open}>
          {t.takeBack}
        </Button>
      )}
      title={t.takeBackTitle(agency.name)}
      lines={[
        { tone: "main", result: t.leaves, detail: t.leavesText },
        { tone: "none", result: t.stays, detail: t.staysText },
      ]}
      confirmLabel={t.takeBack}
      pendingLabel={t.takingBack}
      cancelLabel={t.keep}
      run={() => takeBackFrom(courseId, agency.id)}
    />
  );
}

function SendButton({ courseId, agency }: { courseId: string; agency: TenantRef }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-col items-end gap-1">
      <Button size="sm" className="max-sm:min-h-11" loading={pending} aria-label={t.sendTo(agency.name)} onClick={() => start(async () => setError(await sendTo(courseId, agency.id)))}>
        {t.send}
      </Button>
      {error && (
        <span role="alert" className="text-sm text-error">
          {error}
        </span>
      )}
    </span>
  );
}
