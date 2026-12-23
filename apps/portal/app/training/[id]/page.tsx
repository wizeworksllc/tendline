import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Heading } from "@wizeworks/silicaui-react";
import type { PortalTraining } from "@tendline/contracts";
import { localize } from "@tendline/i18n";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { LessonList, lessonMeta, nextLesson } from "@tendline/ui/course-parts";
import { CircleCheck, Download } from "@tendline/ui/icons";
import { RecordColumns } from "@/components/record-parts";
import { LanguageLink, PAGE, READING, TopBar } from "@/components/top-bar";
import { apiJson, getBranding } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { PortalLesson } from "./lesson-view";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string; done?: string }> };

async function courseOf(id: string) {
  const training = await apiJson<PortalTraining>("/portal/training");
  const course = training?.items.find((c) => c.enrollmentId === id);
  return training && course ? { course, training } : null;
}

export async function generateMetadata({ params }: Props) {
  const found = await courseOf((await params).id);
  const { lang } = await words(await signedIn());
  return { title: found ? localize(found.course.title, lang) : undefined };
}

/**
 * PORTAL-04: one course. The lesson shown is the one asked for, or the one
 * to do next; a lesson still locked shows the next one instead. Below it,
 * every lesson with where the person is.
 */
export default async function CoursePage({ params, searchParams }: Props) {
  const { id } = await params;
  const asked = await searchParams;
  const branding = await getBranding();
  const me = await signedIn();
  const found = await courseOf(id);
  if (!branding || !found) notFound();
  const { course, training } = found;
  const { lang, t } = await words(me);
  const wanted = course.lessons.find((l) => l.id === asked.lesson && l.state !== "locked");
  const lesson = wanted ?? nextLesson(course);
  const after = course.lessons.find((l) => l.position === lesson.position + 1) ?? null;
  const justDone = asked.done ? course.lessons.find((l) => l.id === asked.done && l.state === "done") : undefined;
  const back = `/training/${id}${asked.lesson ? `?lesson=${asked.lesson}` : ""}`;
  const meta = lessonMeta(lesson, course.lessons.length, t);
  const day = (iso: string) => longDay(iso, lang, training.today);

  const title = localize(course.title, lang);
  const out = training.items.length > 1 || training.staff;

  // D-131, a record: the bar holds the course (under the breadcrumb from 1024 px), then the lesson beside the list
  // of lessons. One column under 64rem of page width, the list after the lesson.
  return (
    <>
      <TopBar
        mark={<AgencyMark branding={branding} size="sm" />}
        back={out ? { href: "/training", label: t.back } : undefined}
        crumbs={out ? [{ label: t.training, href: "/training" }, { label: title }] : undefined}
        title={title}
        titleId="course-title"
        language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back={back} />}
        className={READING}
      />
      {/* A reading page: from 1536 px the lesson and its list stop at 80rem, so the video stays short enough to read the lesson under it. */}
      <main className={`${PAGE} ${READING}`}>
        <article aria-labelledby="course-title" className="flex flex-col gap-4 md:gap-5">
          {course.completedOn ? (
            <Alert color="success" variant="soft" role="status">
              <CircleCheck aria-hidden />
              <AlertContent>
                <AlertTitle>{t.courseDone(title, day(course.completedOn))}</AlertTitle>
                <AlertDescription className="flex flex-col items-start gap-2">
                  {t.courseDoneBody}
                  <a href={`/training/${course.enrollmentId}/certificate?lang=${lang}`} target="_blank" rel="noopener" className="link inline-flex min-h-11 items-center gap-2 font-semibold">
                    <Download aria-hidden className="size-4" />
                    {t.certificate}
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

          {me.clients.length > 1 && course.client && <p className="text-sm text-secondary">{t.forClient(course.client.name)}</p>}

          <RecordColumns
            main={
              <PortalLesson
                key={lesson.id}
                lang={lang}
                enrollmentId={course.enrollmentId}
                lesson={lesson}
                next={after ? { id: after.id, open: after.state !== "locked" } : null}
                doneOn={lesson.doneOn ? day(lesson.doneOn) : null}
              >
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-secondary">{meta}</span>
                  <Heading level={2} size={5}>
                    {localize(lesson.title, lang)}
                  </Heading>
                  {lesson.summary && <p className="max-w-prose text-secondary">{localize(lesson.summary, lang)}</p>}
                </div>
              </PortalLesson>
            }
            side={
              <div className="@5xl:sticky @5xl:top-6">
                <LessonList course={course} shown={lesson} lang={lang} t={t} day={day} courseBase="/training" linkAs={Link} />
              </div>
            }
          />
        </article>
      </main>
    </>
  );
}
