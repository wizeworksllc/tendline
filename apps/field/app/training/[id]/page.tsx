import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Heading } from "@wizeworks/silicaui-react";
import { localize, portalWords } from "@tendline/i18n";
import { LessonList, lessonMeta, nextLesson } from "@tendline/ui/course-parts";
import { CircleCheck, Download } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { getMyTraining } from "../data";
import { MyLesson } from "./lesson-view";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string; done?: string }> };

async function courseOf(id: string) {
  const training = await getMyTraining();
  const course = training.items.find((c) => c.enrollmentId === id);
  return course ? { course, many: training.items.length > 1 } : null;
}

export async function generateMetadata({ params }: Props) {
  const [found, { lang, t }] = await Promise.all([courseOf((await params).id), getWords()]);
  return { title: found ? localize(found.course.title, lang) : t.training.title };
}

/**
 * LMS-02: one of the consultant's own courses. The lesson shown is the one
 * asked for, or the one to do next. From 1024 px the lessons are beside it.
 */
export default async function CoursePage({ params, searchParams }: Props) {
  const { id } = await params;
  const asked = await searchParams;
  const found = await courseOf(id);
  if (!found) notFound();
  const { course, many } = found;
  const { lang, t, f } = await getWords();
  const portal = portalWords(lang);
  const title = localize(course.title, lang);
  const wanted = course.lessons.find((l) => l.id === asked.lesson && l.state !== "locked");
  const lesson = wanted ?? nextLesson(course);
  const after = course.lessons.find((l) => l.position === lesson.position + 1) ?? null;
  const justDone = asked.done ? course.lessons.find((l) => l.id === asked.done && l.state === "done") : undefined;

  return (
    <>
      {/* One course opens straight from My training, so there is no list to go back to. */}
      <AppBar start={many ? <BackLink href="/training" label={t.training.backToTraining} /> : undefined} title={title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        {course.completedOn ? (
          <Alert color="success" variant="soft" role="status">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>{t.training.finished(title, f.shortDay(course.completedOn))}</AlertTitle>
              <AlertDescription className="flex flex-col items-start gap-2">
                {t.training.finishedText}
                <a href={`/training/${course.enrollmentId}/certificate`} target="_blank" rel="noopener" className="link inline-flex min-h-11 items-center gap-2 font-semibold">
                  <Download aria-hidden className="size-4" />
                  {t.training.certificate}
                </a>
              </AlertDescription>
            </AlertContent>
          </Alert>
        ) : (
          justDone && (
            <Alert color="success" variant="soft" role="status">
              <CircleCheck aria-hidden />
              <AlertContent>
                <AlertTitle>{portal.lessonDoneNext(localize(lesson.title, lang))}</AlertTitle>
              </AlertContent>
            </Alert>
          )
        )}

        {/* From a tablet the lessons sit beside the lesson; on a wide screen the video stops growing. */}
        <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1fr)_17rem] md:items-start md:gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] min-[1800px]:grid-cols-[minmax(0,64rem)_24rem]">
          <div className="flex min-w-0 flex-col gap-4 md:gap-5">
            <MyLesson
              key={lesson.id}
              lang={lang}
              enrollmentId={course.enrollmentId}
              lesson={lesson}
              next={after ? { id: after.id, open: after.state !== "locked" } : null}
              doneOn={lesson.doneOn ? f.shortDay(lesson.doneOn) : null}
            >
              <div className="flex flex-col gap-1">
                <span className="text-sm text-secondary">{lessonMeta(lesson, course.lessons.length, portal)}</span>
                <Heading level={2} size={5}>
                  {localize(lesson.title, lang)}
                </Heading>
                {lesson.summary && <p className="max-w-prose text-secondary">{localize(lesson.summary, lang)}</p>}
              </div>
            </MyLesson>
          </div>
          <div className="md:sticky md:top-6">
            <LessonList course={course} shown={lesson} lang={lang} t={portal} day={f.shortDay} courseBase="/training" linkAs={Link} />
          </div>
        </div>
      </main>
    </>
  );
}
