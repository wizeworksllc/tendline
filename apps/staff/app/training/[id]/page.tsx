import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Heading, Progress, Table } from "@wizeworks/silicaui-react";
import type { CourseDetail } from "@tendline/contracts";
import { localize, type Lang, type StaffFormat, type StaffWords, type Terms } from "@tendline/i18n";
import { CircleCheck, Download, FileText, Users } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getCourse } from "../data";
import { AssignDialog, EndButton } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.training.courseTitle };
}

type Training = StaffWords["visits"]["training"];
/** What the course parts need to speak the reader's language. */
interface Say {
  lang: Lang;
  t: Training;
  terms: Terms;
  f: StaffFormat;
}

/** LMS-01, LMS-02: one course: its lessons, who has it and how far they are. */
export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { lang, t: words, terms, f }] = await Promise.all([params, rights(), getWords()]);
  const t = words.visits.training;
  const say: Say = { lang, t, terms, f };
  const course = await getCourse(id);
  if (!course) notFound();
  const minutes = course.lessons.reduce((n, l) => n + (l.minutes ?? 0), 0);
  const finished = course.enrollments.filter((e) => e.completedOn).length;
  const summary = [t.lessonCount(course.lessons.length), f.duration(minutes), t.loaded(f.date(course.loadedOn))].join(" · ");
  const title = localize(course.title, lang);

  return (
    <article aria-labelledby="course-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/training">{t.title}</Link></li>
        <li><span aria-current="page">{title}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 id="course-title">{title}</h1>
          {course.summary && <p className="max-w-prose text-secondary">{localize(course.summary, lang)}</p>}
          <p className="text-sm text-secondary">{summary}</p>
        </div>
        {can.training && (course.assignable.length > 0 || course.assignableStaff.length > 0) && (
          <div className="flex max-sm:w-full max-sm:*:flex-1">
            <AssignDialog courseId={course.id} title={title} people={course.assignable} staff={course.assignableStaff} />
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <People course={course} finished={finished} canEnd={can.training} say={say} />
        <Lessons course={course} say={say} />
      </div>
    </article>
  );
}

function People({ course, finished, canEnd, say }: { course: CourseDetail; finished: number; canEnd: boolean; say: Say }) {
  const { lang, t, terms, f } = say;
  const total = course.lessons.length;
  return (
    <Card className="@container min-w-0 self-start">
      <CardBody className={`gap-1 ${course.enrollments.length ? "px-3 pb-2" : "pb-0"}`}>
        <Heading level={2} size={5}>{t.whoHasIt}</Heading>
        <p className="text-sm text-secondary">
          {course.enrollments.length
            ? t.people(course.enrollments.length, finished)
            : t.nobody}
          {canEnd && !course.assignable.length && !course.assignableStaff.length && t.inviteFirst}
        </p>
      </CardBody>
      {course.enrollments.length ? (
        <Table size="sm" stack="lg">
          <caption className="sr-only">{t.peopleWith(localize(course.title, lang))}</caption>
          <thead>
            <tr>
              <th scope="col">{t.person}</th>
              <th scope="col">{t.client}</th>
              <th scope="col">{t.progress}</th>
              <th scope="col">{t.given}</th>
              {canEnd && <th scope="col"><span className="sr-only">{t.actions}</span></th>}
            </tr>
          </thead>
          <tbody>
            {course.enrollments.map((e) => (
              <tr key={e.id}>
                <th scope="row" className="font-normal">
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">{e.person.name}</span>
                    <span className="text-sm text-secondary">
                      {e.person.kind === "staff" ? (e.person.title ?? t.staff) : terms.contactRelationship[e.person.relationship]}
                    </span>
                  </span>
                </th>
                <td data-label={t.client}>
                  {e.client ? (
                    <Link href={`/clients/${e.client.id}`} className="link link-hover">{e.client.name}</Link>
                  ) : (
                    <span className="text-secondary">{t.staffTraining}</span>
                  )}
                </td>
                <td data-label={t.progress}>
                  {e.completedOn ? (
                    <span className="flex flex-col items-start gap-1">
                      <Badge color="success" variant="soft">
                        <CircleCheck aria-hidden />
                        {t.finishedBadge}
                      </Badge>
                      <span className="text-sm text-secondary">{f.dateShort(e.completedOn)}</span>
                      <a href={`/training/${course.id}/certificate/${e.id}`} target="_blank" rel="noopener" className="link link-hover inline-flex items-center gap-1.5 text-sm">
                        <Download aria-hidden className="size-3.5" />
                        {t.certificate}
                      </a>
                    </span>
                  ) : (
                    <span className="flex min-w-32 flex-col gap-1.5">
                      <span className="text-sm tabular-nums">{t.lessonsDone(e.done, total)}</span>
                      <Progress color="primary" size="sm" value={e.done} max={total} aria-label={t.lessonsDone(e.done, total)} />
                    </span>
                  )}
                </td>
                <td data-label={t.given}>
                  <span className="flex flex-col gap-0.5">
                    <span className="whitespace-nowrap">{f.dateShort(e.assignedOn)}</span>
                    {e.assignedBy && <span className="text-sm text-secondary">{t.by(e.assignedBy)}</span>}
                  </span>
                </td>
                {canEnd && (
                  <td>
                    <div className="flex justify-end gap-2">
                      <EndButton courseId={course.id} enrollmentId={e.id} name={e.person.name} finished={Boolean(e.completedOn)} />
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <CardBody>
          <EmptyState
            icon={<Users aria-hidden />}
            title={t.notGiven}
            description={course.assignableStaff.length ? t.notGivenStaff : t.notGivenFamily}
          />
        </CardBody>
      )}
    </Card>
  );
}

function Lessons({ course, say }: { course: CourseDetail; say: Say }) {
  const { lang, t, f } = say;
  return (
    <Card className="self-start">
      <CardBody className="gap-1 pb-1">
        <Heading level={2} size={5}>{t.lessons}</Heading>
        <ol className="flex flex-col">
          {course.lessons.map((l) => (
            <li key={l.id} className="flex gap-3 border-t border-base-300 py-3 first:border-t-0">
              <span aria-hidden className="grid grid-cols-1 size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {l.kind === "document" ? <FileText className="size-3.5" /> : l.position}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">
                  <span className="sr-only">{t.lesson(l.position)}</span>
                  {localize(l.title, lang)}
                </span>
                <span className="text-sm text-secondary">
                  {[
                    l.kind === "document" ? t.pdf : t.video,
                    l.minutes ? f.duration(l.minutes) : null,
                    l.questions ? t.questions(l.questions) : null,
                    l.captions.length ? t.captions(l.captions.map((c) => c.toUpperCase()).join(", ")) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}
