"use client";

import { PageNote } from "../page-note/page-note";
import { useMemo, type ComponentProps, type ElementType } from "react";
import { Card, CardBody, EmptyState, Heading, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import type { CoursePreview, PortalCourse } from "@tendline/contracts";
import { courseBuilderWords, localize, portalWords, type Lang } from "@tendline/i18n";
import { Eye, GraduationCap, X } from "../../icons";
import { LessonList, lessonMeta } from "../training/course-parts";
import { LessonView } from "../training/lesson-view";

export interface CoursePreviewProps {
  course: CoursePreview;
  /** The language the app is in. */
  lang: Lang;
  /** The language the course shows in. It is in the address as "show". */
  shown: Lang;
  /** The lesson asked for; the first when there is none by that ID. */
  lessonId: string | undefined;
  linkAs: ElementType;
  go: (href: string) => void;
  /** Where Close preview goes. */
  closeHref: string;
}

/**
 * LMS-08 (D-118): the course as its learners see it, with every lesson open and nothing
 * saved, in English or Spanish (OTrnPreview). It is the learners' own screen, so what is
 * looked at here is what they get.
 */
export function CoursePreviewPage({ course, lang, shown, lessonId, linkAs, go, closeHref }: CoursePreviewProps) {
  const w = courseBuilderWords(lang).preview;
  const t = portalWords(shown);
  const base = `/training/${course.id}`;
  // Every way on keeps the language being looked at.
  const Link = useMemo<ElementType>(() => {
    const App = linkAs;
    return function PreviewLink({ href, ...rest }: ComponentProps<"a"> & { href: string }) {
      return <App href={shown === "es" ? `${href}&show=es` : href} {...rest} />;
    };
  }, [linkAs, shown]);
  const Out = linkAs;
  const lesson = course.lessons.find((l) => l.id === lessonId) ?? course.lessons[0];
  const learner: PortalCourse = { enrollmentId: "preview", title: course.title, summary: course.summary, client: null, assignedOn: "", lessons: course.lessons, done: 0, completedOn: null };
  const next = lesson && course.lessons.find((l) => l.position === lesson.position + 1);
  const words = courseBuilderWords(lang).lesson;

  return (
    <article aria-labelledby="preview-title" className="flex flex-col gap-page">
      <PageNote color="info" className="flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 basis-72 items-center gap-2.5">
          <Eye aria-hidden className="size-5 shrink-0" />
          <span>
            <strong className="font-semibold">{w.banner}</strong> {w.text}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <Tabs value={shown} onValueChange={(v) => go(`${base}/preview?lesson=${lesson?.id ?? ""}${v === "es" ? "&show=es" : ""}`)}>
            <TabsList aria-label={words.language}>
              <TabsTab value="en">{words.english}</TabsTab>
              <TabsTab value="es">{words.spanish}</TabsTab>
            </TabsList>
          </Tabs>
          <Out href={closeHref} className="btn max-sm:min-h-11">
            <X aria-hidden />
            {w.close}
          </Out>
        </span>
      </PageNote>

      <div lang={shown} className="flex flex-col gap-1.5">
        <h1 id="preview-title">{localize(course.title, shown)}</h1>
        {course.summary && <p className="max-w-prose text-secondary">{localize(course.summary, shown)}</p>}
      </div>

      {lesson ? (
        <div lang={shown} className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,1fr)_17rem] md:items-start lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-page">
          <div className="flex min-w-0 flex-col gap-5">
            {course.notReady.includes(lesson.id) ? (
              <Card>
                <CardBody>
                  <EmptyState icon={<GraduationCap aria-hidden />} title={w.notReady} description={w.notReadyText} />
                </CardBody>
              </Card>
            ) : (
              <LessonView
                key={`${lesson.id}.${shown}`}
                lang={shown}
                enrollmentId="preview"
                lesson={lesson}
                next={next ? { id: next.id, open: true } : null}
                doneOn={null}
                courseBase={base}
                lessonBase={`${base}/preview/lessons`}
                linkAs={Link}
                // Never called: a preview sends nothing.
                finish={() => Promise.resolve({ error: w.notLearned })}
                go={go}
                preview={w.notLearned}
              >
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-secondary">{lessonMeta(lesson, course.lessons.length, t)}</span>
                  <Heading level={2} size={5}>{localize(lesson.title, shown) || courseBuilderWords(shown).untitled}</Heading>
                  {lesson.summary && <p className="max-w-prose text-secondary">{localize(lesson.summary, shown)}</p>}
                </div>
              </LessonView>
            )}
          </div>
          <div className="md:sticky md:top-6">
            <LessonList course={learner} shown={lesson} lang={shown} t={t} day={(iso) => iso} courseBase={base} linkAs={Link} />
          </div>
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<GraduationCap aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        </Card>
      )}
    </article>
  );
}
