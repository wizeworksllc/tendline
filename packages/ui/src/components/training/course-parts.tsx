import type { ElementType } from "react";
import { Card, CardBody, Heading, Progress } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import type { PortalCourse, PortalLesson } from "@tendline/contracts";
import { localize, type Lang, type PortalWords } from "@tendline/i18n";
import { Check, ChevronRight, CircleCheck, Lock } from "../../icons";

/** The lesson to go on with: the open one, or the first when all are done. */
export const nextLesson = (c: PortalCourse) => c.lessons.find((l) => l.state === "open") ?? c.lessons[0]!;

/**
 * One assigned course as a card: its name, how far the person is, and the
 * next lesson. The whole card opens the course at that lesson. Used by the
 * family portal and by a staff member's own training.
 */
export function CourseCard({
  course,
  lang,
  t,
  day,
  courseBase,
  linkAs,
  client,
}: {
  course: PortalCourse;
  lang: Lang;
  t: PortalWords;
  /** A date as the page writes it. */
  day: (iso: string) => string;
  courseBase: string;
  linkAs?: ElementType;
  /** The client the course is for, when the person has more than one. */
  client?: string | null;
}) {
  const Link: ElementType = linkAs ?? "a";
  const next = nextLesson(course);
  const total = course.lessons.length;
  return (
    <Link
      href={`${courseBase}/${course.enrollmentId}${course.completedOn ? "" : `?lesson=${next.id}`}`}
      className={clickableCardClasses({ className: "gap-2.5 px-4 py-3.5 text-base-content no-underline" })}
    >
      <span className="flex items-baseline justify-between gap-3">
        <Heading level={2} size={6} className="min-w-0">
          {localize(course.title, lang)}
        </Heading>
        <span className="shrink-0 text-sm text-secondary">{t.progress(course.done, total)}</span>
      </span>
      {client && <span className="-mt-2 text-sm text-secondary">{t.forClient(client)}</span>}
      <Progress color={course.completedOn ? "success" : "primary"} size="sm" value={course.done} max={total} aria-label={t.progress(course.done, total)} />
      <span className="flex items-center gap-2 font-semibold text-primary">
        {course.completedOn ? (
          <>
            <CircleCheck aria-hidden className="size-4.5 text-success" />
            <span className="flex-1 text-success">{t.finishedOn(day(course.completedOn))}</span>
          </>
        ) : (
          <span className="min-w-0 flex-1">{course.done ? t.continueWith(localize(next.title, lang)) : t.startWith(localize(next.title, lang))}</span>
        )}
        <ChevronRight aria-hidden className="size-4.5 shrink-0 text-base-content" />
      </span>
    </Link>
  );
}

/** Every lesson of a course with where the person is; the one on screen is marked. Locked lessons are not links. */
export function LessonList({
  course,
  shown,
  lang,
  t,
  day,
  courseBase,
  linkAs,
}: {
  course: PortalCourse;
  shown: PortalLesson;
  lang: Lang;
  t: PortalWords;
  day: (iso: string) => string;
  courseBase: string;
  linkAs?: ElementType;
}) {
  const Link: ElementType = linkAs ?? "a";
  return (
    <Card>
      <CardBody className="gap-1 px-4 pt-3.5 pb-1 md:px-5 md:pt-4">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>
            {t.yourLessons}
          </Heading>
          <span className="text-sm text-secondary">{t.progress(course.done, course.lessons.length)}</span>
        </div>
        <ol className="flex flex-col">
          {course.lessons.map((l) => {
            const status =
              l.state === "done"
                ? t.doneOn(day(l.doneOn!))
                : l.state === "locked"
                  ? t.opensAfter(l.position - 1)
                  : l.kind === "document"
                    ? l.questions.length
                      ? t.readThenQuestions(l.questions.length)
                      : t.readThen
                    : l.questions.length
                      ? t.watchThen(l.questions.length)
                      : t.watchIt;
            const mark =
              l.state === "done"
                ? "bg-success/15 text-success"
                : l.state === "open"
                  ? "bg-primary text-primary-content"
                  : "bg-base-200 text-secondary ring-1 ring-base-300 ring-inset";
            const here = l.id === shown.id;
            const body = (
              <>
                <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${mark}`}>
                  {l.state === "done" ? <Check className="size-4" /> : l.state === "locked" ? <Lock className="size-3.5" /> : l.position}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={`font-semibold ${here ? "text-primary" : ""}`}>
                    <span className="sr-only">{t.lessonOf(l.position, course.lessons.length)}: </span>
                    {localize(l.title, lang)}
                  </span>
                  <span className="text-sm text-secondary">{status}</span>
                </span>
              </>
            );
            return (
              <li key={l.id} className="border-t border-base-300 first:border-t-0">
                {l.state === "locked" ? (
                  <div className="flex min-h-14 items-center gap-3 py-3">{body}</div>
                ) : (
                  <Link
                    href={`${courseBase}/${course.enrollmentId}?lesson=${l.id}`}
                    aria-current={here ? "step" : undefined}
                    className="flex min-h-14 items-center gap-3 py-3 text-base-content no-underline"
                  >
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </CardBody>
    </Card>
  );
}

/** The line above a lesson's title: its place, how long it takes, its captions. */
export function lessonMeta(lesson: PortalLesson, total: number, t: PortalWords): string {
  return [
    t.lessonOf(lesson.position, total),
    lesson.minutes ? (lesson.kind === "video" ? t.minutes(lesson.minutes) : t.readMinutes(lesson.minutes)) : null,
    lesson.captions.length ? t.captionsIn(lesson.captions) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
