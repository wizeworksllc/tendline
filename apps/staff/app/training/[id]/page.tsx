import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, Card, CardBody, EmptyState, Progress, Table } from "@wizeworks/silicaui-react";
import { COURSE_PEOPLE_SORTS, COURSE_PEOPLE_SORT_START, listSort, sortRows, type CourseDetail, type CoursePeopleSort } from "@tendline/contracts";
import { courseBuilderWords, localize, staffWords, type Lang, type StaffFormat, type StaffWords, type Terms } from "@tendline/i18n";
import { CourseBadge, LESSON_ICON, editHref, previewHref } from "@tendline/ui/course-builder";
import { longLength } from "@tendline/ui/course-builder/lines";
import { ChevronRight, CircleCheck, Clock, Download, Eye, Info, Pencil, Users } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { IndexFilters, ListRows, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ONE_PAGE } from "@/components/record-lists/record-lists";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { LiveMenu, PutBack } from "../builder";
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

/**
 * LMS-01, LMS-02: one course people can get: who has it and how far they are, and its
 * lessons (OTrnOne, OTrnFrom). A course never published has only its builder.
 */
export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const [{ id }, { sort }, can, { lang, t: words, terms, f }] = await Promise.all([params, searchParams, rights(), getWords()]);
  const t = words.visits.training;
  const say: Say = { lang, t, terms, f };
  const course = await getCourse(id);
  if (!course) notFound();
  if (!course.published) redirect(editHref(id));
  const title = localize(course.title, lang);
  const about = course.summary && localize(course.summary, lang);
  const minutes = course.lessons.reduce((n, l) => n + (l.minutes ?? 0), 0);
  const size = `${t.lessonCount(course.lessons.length)}, ${longLength(minutes, lang)}.`;
  const retired = course.status === "retired";
  const builds = course.canBuild && !course.byTendline;
  const give = !retired && can.training && (course.assignable.length > 0 || course.assignableStaff.length > 0);

  return (
    <article aria-labelledby="course-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.title, href: "/training" }, { label: title }]} />
      <RecordHeader
        titleId="course-title"
        title={title}
        badge={retired && <CourseBadge status="retired" lang={lang} />}
        facts={[about && (/[.!?]$/.test(about) ? about : `${about}.`), size].filter(Boolean).join(" ")}
        actions={
          <>
            {builds && !retired ? (
              <Link href={editHref(id)} className="btn">
                <Pencil aria-hidden />
                {t.editCourse}
              </Link>
            ) : (
              <Link href={previewHref(id)} className="btn">
                <Eye aria-hidden />
                {t.preview}
              </Link>
            )}
            {give && <AssignDialog courseId={id} title={title} people={course.assignable} staff={course.assignableStaff} />}
            {builds && (retired ? <PutBack courseId={id} /> : <LiveMenu course={{ id, title: course.title, status: course.status }} />)}
          </>
        }
      />

      <Notice course={course} retired={retired} say={say} />

      {/* D-131: who has the course in the main column, its lessons beside it. */}
      <RecordColumns
        main={<People course={course} canEnd={can.training} sort={sort} say={say} />}
        side={<Lessons course={course} say={say} />}
      />
    </article>
  );
}

/** One line under the header: changes nobody sees yet, who made the course, or that it is retired. */
function Notice({ course, retired, say: { t, f } }: { course: CourseDetail; retired: boolean; say: Say }) {
  const line = retired
    ? { icon: Info, title: t.retiredTitle, text: t.retiredText }
    : course.byTendline
      ? { icon: Info, title: t.byTendlineTitle, text: t.byTendlineText }
      : course.waiting
        ? { icon: Clock, title: t.changesTitle, text: t.changesText(f.dateShort(course.waiting.on), course.waiting.by) }
        : null;
  if (!line) return null;
  const Icon = line.icon;
  return (
    <PageNote color="info" className="flex-wrap items-center gap-x-3 gap-y-2" icon={<Icon aria-hidden />}>
      <span className="min-w-0 flex-1 basis-64">
        <strong className="font-semibold">{line.title}</strong> {line.text}
      </span>
      {!retired && course.waiting && (
        <Link href={editHref(course.id)} className="link link-primary font-semibold">
          {t.review}
        </Link>
      )}
    </PageNote>
  );
}

function People({ course, canEnd, sort, say }: { course: CourseDetail; canEnd: boolean; sort: string | undefined; say: Say }) {
  const { lang, t, terms, f } = say;
  const total = course.lessons.length;
  const noMatch = staffWords(lang).office.records.staff;
  const finished = course.enrollments.filter((e) => e.completedOn).length;
  // D-161: ten a page, sorted by a column's name; more than one page has the search bar.
  const people = sortRows(course.enrollments, listSort(sort, COURSE_PEOPLE_SORTS, COURSE_PEOPLE_SORT_START), {
    person: (e) => e.person.name,
    client: (e) => e.client?.name ?? null,
    progress: (e) => (e.completedOn ? total + 1 : e.done),
    given: (e) => e.assignedOn,
  });
  const columns: Record<CoursePeopleSort, SortColumn<CoursePeopleSort>> = {
    person: { key: "person", label: t.person, holds: "text" },
    client: { key: "client", label: t.client, holds: "text" },
    progress: { key: "progress", label: t.progress, holds: "number" },
    given: { key: "given", label: t.given, holds: "date" },
  };
  const head = (key: CoursePeopleSort) => <SortHead column={columns[key]} start={COURSE_PEOPLE_SORT_START} />;
  // Staff only: the column for whose individual it is would say the same on each row.
  const clients = course.enrollments.some((e) => e.client);
  return (
    <RecordSection
      id="people-title"
      title={t.whoHasIt}
      card={false}
    >
      <p className="text-sm text-secondary">
        {course.enrollments.length
          ? t.people(course.enrollments.length, finished)
          : t.nobody}
        {canEnd && !course.assignable.length && !course.assignableStaff.length && t.inviteFirst}
      </p>
      <ListSearch>
        <IndexList toolbar={people.length > ONE_PAGE ? <IndexFilters filters={[]} find="find" sorts={{ columns: Object.values(columns).filter((c) => clients || c.key !== "client"), start: COURSE_PEOPLE_SORT_START }} /> : undefined}>
          {people.length ? (
            <ListRows rows={people.map((e) => ({ id: e.id, text: `${e.person.name} ${e.client?.name ?? ""}` }))} empty={<Card><CardBody><EmptyState size="sm" icon={<Users aria-hidden />} title={noMatch.noMatch} description={noMatch.noMatchText} /></CardBody></Card>}>
              <Card className="@container min-w-0">
                <Table size="sm" stack="xl">
                  <caption className="sr-only">{t.peopleWith(localize(course.title, lang))}</caption>
                  <thead>
                    <tr>
                      {head("person")}
                      {clients && head("client")}
                      {head("progress")}
                      {head("given")}
                      {canEnd && <th scope="col"><span className="sr-only">{t.actions}</span></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {people.map((e) => (
                      <RowShown key={e.id} id={e.id}>
                        <tr>
                          <th scope="row" className="font-normal">
                            <span className="flex items-center gap-3">
                              <PersonAvatar name={e.person.name} photoId={null} size="sm" label={false} className="flex-none" />
                              <span className="flex flex-col gap-0.5">
                                <span className="font-semibold">{e.person.name}</span>
                                <span className="text-sm text-secondary">
                                  {e.person.kind === "staff" ? (e.person.title ?? t.staff) : terms.contactRelationship[e.person.relationship]}
                                </span>
                              </span>
                            </span>
                          </th>
                          {clients && (
                            <td data-label={t.client}>
                              {e.client ? (
                                <Link href={`/individuals/${e.client.id}`} className="link link-hover">{e.client.name}</Link>
                              ) : (
                                <span className="text-secondary">{t.staffTraining}</span>
                              )}
                            </td>
                          )}
                          <td>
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
                      </RowShown>
                    ))}
                  </tbody>
                </Table>
              </Card>
            </ListRows>
          ) : (
            <Card><CardBody>
              <EmptyState
                icon={<Users aria-hidden />}
                title={t.notGiven}
                description={course.assignableStaff.length ? t.notGivenStaff : t.notGivenFamily}
              />
            </CardBody></Card>
          )}
        </IndexList>
      </ListSearch>
    </RecordSection>
  );
}

/** The lessons people see now. Each opens the preview: the learner's own screen. */
function Lessons({ course, say }: { course: CourseDetail; say: Say }) {
  const { lang, t, f } = say;
  const kind = courseBuilderWords(lang).kind;
  return (
    <RecordSection id="lessons-title" title={t.lessons} card={false}>
      <p className="text-sm text-secondary">{t.openOne}</p>
      <Card className="overflow-hidden">
        <ol>
          {course.lessons.map((l) => {
            const Icon = LESSON_ICON[l.kind];
            return (
              <li key={l.id} className="row-link-host flex items-center gap-3 border-t border-base-300 px-4 py-3 first:border-t-0 sm:px-5">
                <Icon aria-hidden className="size-5 shrink-0 text-primary" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link href={previewHref(course.id, l.id)} className="link link-hover row-link font-semibold">
                    {t.lessonName(l.position, localize(l.title, lang))}
                  </Link>
                  <span className="text-sm text-secondary">
                    {[kind[l.kind], l.minutes ? f.duration(l.minutes) : null, l.questions ? t.questions(l.questions) : null].filter(Boolean).join(", ")}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
              </li>
            );
          })}
        </ol>
      </Card>
    </RecordSection>
  );
}
