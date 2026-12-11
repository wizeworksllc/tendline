import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Heading } from "@wizeworks/silicaui-react";
import { portalWords } from "@tendline/i18n";
import { LessonList, lessonMeta, nextLesson } from "@tendline/ui/course-parts";
import { CircleCheck, Download } from "@tendline/ui/icons";
import { formatDay } from "@/lib/format";
import { getMyTraining } from "../data";
import { MyLesson } from "./lesson-view";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string; done?: string }> };

async function courseOf(id: string) {
  const training = await getMyTraining();
  const course = training.items.find((c) => c.enrollmentId === id);
  return course ? { course, many: training.items.length > 1 } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await courseOf((await params).id);
  return { title: found?.course.title.en ?? "My training" };
}

/**
 * LMS-02: one of the person's own courses. The lesson shown is the one asked
 * for, or the one to do next; a locked lesson shows the next one instead.
 * Beside it, every lesson with where the person is.
 */
export default async function MyCoursePage({ params, searchParams }: Props) {
  const { id } = await params;
  const asked = await searchParams;
  const found = await courseOf(id);
  if (!found) notFound();
  const { course, many } = found;
  const t = portalWords("en");
  const wanted = course.lessons.find((l) => l.id === asked.lesson && l.state !== "locked");
  const lesson = wanted ?? nextLesson(course);
  const after = course.lessons.find((l) => l.position === lesson.position + 1) ?? null;
  const justDone = asked.done ? course.lessons.find((l) => l.id === asked.done && l.state === "done") : undefined;

  return (
    <article aria-labelledby="course-title" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        {many && (
          <Breadcrumb>
            <li><Link href="/my-training">My training</Link></li>
            <li><span aria-current="page">{course.title.en}</span></li>
          </Breadcrumb>
        )}
        <h1 id="course-title">{course.title.en}</h1>
        {course.summary && <p className="max-w-prose text-secondary">{course.summary.en}</p>}
      </div>

      {course.completedOn ? (
        <Alert color="success" variant="soft" role="status">
          <CircleCheck aria-hidden />
          <AlertContent>
            <AlertTitle>You finished {course.title.en} on {formatDay(course.completedOn)}</AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-2">
              The office can see that you finished. You can open any lesson again.
              <a href={`/my-training/${course.enrollmentId}/certificate`} target="_blank" rel="noopener" className="link inline-flex min-h-11 items-center gap-2 font-semibold">
                <Download aria-hidden className="size-4" />
                Download your certificate
              </a>
            </AlertDescription>
          </AlertContent>
        </Alert>
      ) : (
        justDone && (
          <Alert color="success" variant="soft" role="status">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>{t.lessonDoneNext(lesson.title.en)}</AlertTitle>
            </AlertContent>
          </Alert>
        )
      )}

      {/* From 1024 px the lesson is on the left and the list of lessons beside it. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <MyLesson
            key={lesson.id}
            lang="en"
            enrollmentId={course.enrollmentId}
            lesson={lesson}
            next={after ? { id: after.id, open: after.state !== "locked" } : null}
            doneOn={lesson.doneOn ? formatDay(lesson.doneOn) : null}
          >
            <div className="flex flex-col gap-1">
              <span className="text-sm text-secondary">{lessonMeta(lesson, course.lessons.length, t)}</span>
              <Heading level={2} size={4}>
                {lesson.title.en}
              </Heading>
              {lesson.summary && <p className="max-w-prose text-secondary">{lesson.summary.en}</p>}
            </div>
          </MyLesson>
        </div>
        <div className="lg:sticky lg:top-6">
          <LessonList course={course} shown={lesson} lang="en" t={t} day={formatDay} courseBase="/my-training" linkAs={Link} />
        </div>
      </div>
    </article>
  );
}
