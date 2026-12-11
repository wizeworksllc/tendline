import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Breadcrumb, Card, CardBody, EmptyState, Heading, Progress, Table } from "@wizeworks/silicaui-react";
import type { CourseDetail } from "@tendline/contracts";
import { CircleCheck, Download, FileText, Users } from "@tendline/ui/icons";
import { formatDay, formatShortDay } from "@/lib/format";
import { rights } from "@/lib/rights";
import { words } from "@/lib/words";
import { getCourse } from "../data";
import { AssignDialog, EndButton } from "../dialogs";

export const metadata: Metadata = { title: "Course" };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** LMS-01, LMS-02: one course: its lessons, who has it and how far they are. */
export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can] = await Promise.all([params, rights()]);
  const course = await getCourse(id);
  if (!course) notFound();
  const minutes = course.lessons.reduce((n, l) => n + (l.minutes ?? 0), 0);
  const finished = course.enrollments.filter((e) => e.completedOn).length;
  const summary = [plural(course.lessons.length, "lesson"), `${minutes} min`, `loaded ${formatDay(course.loadedOn)}`].join(" · ");

  return (
    <article aria-labelledby="course-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/training">Training</Link></li>
        <li><span aria-current="page">{course.title.en}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 id="course-title">{course.title.en}</h1>
          {course.summary && <p className="max-w-prose text-secondary">{course.summary.en}</p>}
          <p className="text-sm text-secondary">{summary}</p>
        </div>
        {can.training && (course.assignable.length > 0 || course.assignableStaff.length > 0) && (
          <AssignDialog courseId={course.id} title={course.title.en} people={course.assignable} staff={course.assignableStaff} />
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <People course={course} finished={finished} canEnd={can.training} />
        <Lessons course={course} />
      </div>
    </article>
  );
}

function People({ course, finished, canEnd }: { course: CourseDetail; finished: number; canEnd: boolean }) {
  const total = course.lessons.length;
  return (
    <Card className="@container min-w-0 self-start">
      <CardBody className="gap-1 pb-0">
        <Heading level={2} size={5}>Who has it</Heading>
        <p className="text-sm text-secondary">
          {course.enrollments.length
            ? `${plural(course.enrollments.length, "person", "people")}, ${finished} finished.`
            : "Nobody has this course yet."}
          {canEnd && !course.assignable.length && !course.assignableStaff.length && " To give it to someone, first invite them to the family portal from the client's Contacts, or to sign in from Staff."}
        </p>
      </CardBody>
      {course.enrollments.length ? (
        <Table stack="lg">
          <caption className="sr-only">People who have {course.title.en}</caption>
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col">Client</th>
              <th scope="col">Progress</th>
              <th scope="col">Given</th>
              {canEnd && <th scope="col"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {course.enrollments.map((e) => (
              <tr key={e.id}>
                <th scope="row" className="font-normal">
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">{e.person.name}</span>
                    <span className="text-sm text-secondary">
                      {e.person.kind === "staff" ? (e.person.title ?? "Staff") : words.contactRelationship[e.person.relationship]}
                    </span>
                  </span>
                </th>
                <td data-label="Client">
                  {e.client ? (
                    <Link href={`/clients/${e.client.id}`} className="link link-hover">{e.client.name}</Link>
                  ) : (
                    <span className="text-secondary">Staff training</span>
                  )}
                </td>
                <td data-label="Progress">
                  {e.completedOn ? (
                    <span className="flex flex-col items-start gap-1">
                      <Badge color="success" variant="soft">
                        <CircleCheck aria-hidden />
                        Finished {formatShortDay(e.completedOn)}
                      </Badge>
                      <a href={`/training/${course.id}/certificate/${e.id}`} target="_blank" rel="noopener" className="link link-hover inline-flex items-center gap-1.5 text-sm">
                        <Download aria-hidden className="size-3.5" />
                        Certificate
                      </a>
                    </span>
                  ) : (
                    <span className="flex min-w-32 flex-col gap-1.5">
                      <span className="text-sm tabular-nums">{e.done} of {total} lessons</span>
                      <Progress color="primary" size="sm" value={e.done} max={total} aria-label={`${e.done} of ${total} lessons`} />
                    </span>
                  )}
                </td>
                <td data-label="Given">
                  <span className="flex flex-col gap-0.5">
                    <span className="whitespace-nowrap">{formatShortDay(e.assignedOn)}</span>
                    {e.assignedBy && <span className="text-sm text-secondary">by {e.assignedBy}</span>}
                  </span>
                </td>
                {canEnd && (
                  <td className="text-end">
                    <EndButton courseId={course.id} enrollmentId={e.id} name={e.person.name} finished={Boolean(e.completedOn)} />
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
            title="Not given to anyone"
            description={
              course.assignableStaff.length
                ? "Give it to a staff member, or to a parent, guardian or facility contact who uses the family portal. They get an email with the link."
                : "Give it to a parent, guardian or facility contact who uses the family portal. They get an email with the link."
            }
          />
        </CardBody>
      )}
    </Card>
  );
}

function Lessons({ course }: { course: CourseDetail }) {
  return (
    <Card className="self-start">
      <CardBody className="gap-1 pb-1">
        <Heading level={2} size={5}>Lessons</Heading>
        <ol className="flex flex-col">
          {course.lessons.map((l) => (
            <li key={l.id} className="flex gap-3 border-t border-base-300 py-3 first:border-t-0">
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-[13px] font-bold text-primary">
                {l.kind === "document" ? <FileText className="size-3.5" /> : l.position}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">
                  <span className="sr-only">Lesson {l.position}: </span>
                  {l.title.en}
                </span>
                <span className="text-sm text-secondary">
                  {[
                    l.kind === "document" ? "PDF" : "Video",
                    l.minutes ? `${l.minutes} min` : null,
                    l.questions ? plural(l.questions, "question") : null,
                    l.captions.length ? `captions: ${l.captions.map((c) => (c === "es" ? "Spanish" : "English")).join(", ")}` : null,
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
