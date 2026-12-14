import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Heading } from "@wizeworks/silicaui-react";
import { localize, portalWords } from "@tendline/i18n";
import { LessonList, lessonMeta, nextLesson } from "@tendline/ui/course-parts";
import { CircleCheck, Download } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";
import { getMyTraining } from "../data";
import { MyLesson } from "./lesson-view";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string; done?: string }> };

async function courseOf(id: string) {
  const training = await getMyTraining();
  const course = training.items.find((c) => c.enrollmentId === id);
  return course ? { course, many: training.items.length > 1 } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [found, { lang, t }] = await Promise.all([courseOf((await params).id), getWords()]);
  return { title: found ? localize(found.course.title, lang) : t.visits.myTraining.title };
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
  const { lang, t: words, f } = await getWords();
  const t = portalWords(lang);
  const mine = words.visits.myTraining;
  const title = localize(course.title, lang);
  const wanted = course.lessons.find((l) => l.id === asked.lesson && l.state !== "locked");
  const lesson = wanted ?? nextLesson(course);
  const after = course.lessons.find((l) => l.position === lesson.position + 1) ?? null;
  const justDone = asked.done ? course.lessons.find((l) => l.id === asked.done && l.state === "done") : undefined;

  return (
    <article aria-labelledby="course-title" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        {/* LMS-02: the trail always says My training. With one course, My training opens this page, so it is not a link. */}
        <Breadcrumb>
          <li>{many ? <Link href="/my-training">{mine.title}</Link> : <span>{mine.title}</span>}</li>
          <li><span aria-current="page">{title}</span></li>
        </Breadcrumb>
        <h1 id="course-title">{title}</h1>
        {course.summary && <p className="max-w-prose text-secondary">{localize(course.summary, lang)}</p>}
      </div>

      {course.completedOn ? (
        <Alert color="success" variant="soft" role="status">
          <CircleCheck aria-hidden />
          <AlertContent>
            <AlertTitle>{mine.finished(title, f.date(course.completedOn))}</AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-2">
              {mine.finishedText}
              <a href={`/my-training/${course.enrollmentId}/certificate`} target="_blank" rel="noopener" className="link inline-flex min-h-11 items-center gap-2 font-semibold">
                <Download aria-hidden className="size-4" />
                {mine.download}
              </a>
            </AlertDescription>
          </AlertContent>
        </Alert>
      ) : (
        justDone && (
          <Alert color="success" variant="soft" role="status">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>{t.lessonDoneNext(localize(lesson.title, lang))}</AlertTitle>
            </AlertContent>
          </Alert>
        )
      )}

      {/* From a tablet the lesson is on the left and the list of lessons beside it; on a wide screen the video stops growing. */}
      <div className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,1fr)_17rem] md:items-start lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] min-[1800px]:grid-cols-[minmax(0,64rem)_24rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <MyLesson
            key={lesson.id}
            lang={lang}
            enrollmentId={course.enrollmentId}
            lesson={lesson}
            next={after ? { id: after.id, open: after.state !== "locked" } : null}
            doneOn={lesson.doneOn ? f.date(lesson.doneOn) : null}
          >
            <div className="flex flex-col gap-1">
              <span className="text-sm text-secondary">{lessonMeta(lesson, course.lessons.length, t)}</span>
              <Heading level={2} size={4}>
                {localize(lesson.title, lang)}
              </Heading>
              {lesson.summary && <p className="max-w-prose text-secondary">{localize(lesson.summary, lang)}</p>}
            </div>
          </MyLesson>
        </div>
        <div className="md:sticky md:top-6">
          <LessonList course={course} shown={lesson} lang={lang} t={t} day={f.date} courseBase="/my-training" linkAs={Link} />
        </div>
      </div>
    </article>
  );
}
