import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardBody, EmptyState, MetadataItem, MetadataList, Progress, Table } from "@wizeworks/silicaui-react";
import { COURSE_AGENCY_SORTS, listSize, listSort, pageRows, sortRows, type CourseAgencySort, type PlatformCourseDetail } from "@tendline/contracts";
import { consoleWords, courseBuilderWords, terms } from "@tendline/i18n";
import { CourseBadge, LESSON_ICON, editHref, previewHref } from "@tendline/ui/course-builder";
import { length, longLength } from "@tendline/ui/course-builder/lines";
import { Building2, ChevronRight, Clock, Eye, Info, Pencil } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { ListFoot, SortHead } from "@/components/list-parts";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { currentOperator } from "@/lib/api";
import { clock } from "@/lib/format";
import { AgencyButton, EditReach, LiveMenu, PutBack } from "../builder";
import { getCourse } from "../data";

const t = consoleWords.training;

export const metadata: Metadata = { title: t.courseTitle };

const AGENCY_START: CourseAgencySort = "name";
const COLUMNS: Record<CourseAgencySort, SortColumn<CourseAgencySort>> = {
  name: { key: "name", label: t.agency, holds: "text" },
  sent: { key: "sent", label: t.sent, holds: "date" },
  finished: { key: "finished", label: t.finished, holds: "number" },
};
const head = (key: CourseAgencySort) => <SortHead column={COLUMNS[key]} start={AGENCY_START} />;

/** LMS-10, LMS-11: one Tendline course: which agencies have it, how far their people are, and who takes it (OTrnConOne). */
export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string; page?: string; size?: string }> }) {
  const [{ id }, { sort, page, size: rows }, me] = await Promise.all([params, searchParams, currentOperator()]);
  const course = await getCourse(id);
  if (!course) notFound();
  const isAdmin = me?.roles.includes("platform_admin") ?? false;
  if (!course.published && isAdmin) redirect(editHref(id));
  const retired = course.status === "retired";
  const about = course.summary?.en;
  const minutes = course.lessons.reduce((n, l) => n + (l.minutes ?? 0), 0);
  const size = t.size(course.lessons.length, longLength(minutes, "en"));
  const canSend = isAdmin && course.published && !retired;

  // D-131, a record: the breadcrumb, the course's header (its name and state, its size, and Preview, Edit course
  // and More), then the agencies that have it beside its summary, lessons and who takes it.
  return (
    <article aria-labelledby="course-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.title, href: "/training" }, { label: course.title.en }]} />
      <RecordHeader
        titleId="course-title"
        title={course.title.en}
        badge={(retired || !course.published) && <CourseBadge status={course.status} lang="en" />}
        facts={size}
        actions={
          <>
            {course.published && (
              <Link href={previewHref(id)} className="btn">
                <Eye aria-hidden />
                {t.preview}
              </Link>
            )}
            {canSend && (
              <Link href={editHref(id)} className="btn btn-primary">
                <Pencil aria-hidden />
                {t.editCourse}
              </Link>
            )}
            {isAdmin && (retired ? <PutBack courseId={id} /> : <LiveMenu course={{ id, title: course.title, status: course.status }} />)}
          </>
        }
      />

      <Notice course={course} retired={retired} isAdmin={isAdmin} />

      <RecordColumns
        main={<Agencies course={course} canSend={canSend} sort={sort} page={page} size={listSize(rows)} />}
        side={
          <>
            <RecordSection id="about" title={t.aboutCourse}>
              <CardBody>
                <p className={about ? "max-w-prose" : "text-secondary"}>{about ?? t.noSummary}</p>
              </CardBody>
            </RecordSection>
            <Lessons course={course} />
            <WhoTakesIt course={course} canEdit={canSend} />
          </>
        }
      />
    </article>
  );
}

/** What the line under the header says: a draft, saved changes nobody sees yet, or a retired course. */
function noticeOf(course: PlatformCourseDetail, retired: boolean) {
  if (retired) return { icon: Info, title: t.retiredTitle, text: t.retiredText };
  if (!course.published) return { icon: Info, title: t.draftTitle, text: t.draftText };
  return course.status === "changed" ? { icon: Clock, title: t.changesTitle, text: t.changesText } : null;
}

function Notice({ course, retired, isAdmin }: { course: PlatformCourseDetail; retired: boolean; isAdmin: boolean }) {
  const line = noticeOf(course, retired);
  if (!line) return null;
  const Icon = line.icon;
  return (
    <PageNote color="info" className="flex-wrap items-center gap-x-3 gap-y-2" icon={<Icon aria-hidden />}>
      <span className="min-w-0 flex-1 basis-64">
        <strong className="font-semibold">{line.title}</strong> {line.text}
      </span>
      {course.status === "changed" && isAdmin && (
        <Link href={editHref(course.id)} className="link link-primary font-semibold">
          {t.review}
        </Link>
      )}
    </PageNote>
  );
}

async function Agencies({ course, canSend, sort, page, size }: { course: PlatformCourseDetail; canSend: boolean; sort: string | undefined; page: string | undefined; size: number }) {
  const c = await clock();
  const count = course.agencies.length;
  const { items: rows, page: at } = pageRows(
    sortRows(course.agencies, listSort(sort, COURSE_AGENCY_SORTS, AGENCY_START), {
      name: (a) => a.tenant.name,
      sent: (a) => a.sentAt,
      finished: (a) => (a.assigned ? a.finished / a.assigned : null),
    }),
    page,
    size,
  );
  return (
    <RecordSection
      id="agencies"
      title={t.agencies}
      card={false}
    >
      <p className="text-sm text-secondary">{t.haveIt(course.agencies.filter((a) => a.sent).length, count, course.reach.allAgencies && course.published)}</p>
      {count ? (
        <IndexList>
        <Card className="@container min-w-0">
          <Table size="sm" stack="xl">
            <caption className="sr-only">{t.agencies}</caption>
            <thead>
              <tr>
                {head("name")}
                {head("sent")}
                {head("finished")}
                {canSend && <th scope="col"><span className="sr-only">{t.actions}</span></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.tenant.id}>
                  <th scope="row">{a.tenant.name}</th>
                  <td data-label={t.sent} className="whitespace-nowrap">
                    {a.sent ? (a.sentAt ? c.day(a.sentAt) : t.onItsWay) : <span className="text-secondary">{t.notSent}</span>}
                  </td>
                  <td data-label={t.finished}>
                    {a.assigned ? (
                      <span className="flex min-w-32 flex-col gap-1.5">
                        <span className="text-sm tabular-nums">{t.people(a.finished, a.assigned)}</span>
                        <Progress color="primary" size="sm" value={a.finished} max={a.assigned} aria-label={t.people(a.finished, a.assigned)} />
                      </span>
                    ) : (
                      <span className="text-secondary">{t.nobody}</span>
                    )}
                  </td>
                  {canSend && (
                    <td>
                      <div className="flex justify-end">
                        <AgencyButton courseId={course.id} agency={a.tenant} sent={a.sent} />
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <ListFoot page={at} total={count} />
        </IndexList>
        ) : (
          <Card><CardBody>
            <EmptyState icon={<Building2 aria-hidden />} title={t.noAgencies} description={t.noAgenciesText} />
          </CardBody></Card>
        )}
      <p className="text-sm text-secondary">{t.countsOnly}</p>
    </RecordSection>
  );
}

function Lessons({ course }: { course: PlatformCourseDetail }) {
  const kind = courseBuilderWords("en").kind;
  return (
    <RecordSection id="lessons" title={t.lessons} card={false}>
      <Card className="@container">
        <Table size="sm" stack="xl">
          <caption className="sr-only">{t.lessonsText}</caption>
          <thead>
            <tr>
              <th scope="col">{t.lesson}</th>
              {course.assigned > 0 && <th scope="col">{t.finished}</th>}
              {course.published && <th scope="col" className="w-px"><span className="sr-only">{t.preview}</span></th>}
            </tr>
          </thead>
          <tbody>
            {course.lessons.map((l) => {
              const Icon = LESSON_ICON[l.kind];
              const name = t.lessonName(l.position, l.title.en);
              return (
                <tr key={l.id} className={course.published ? "row-link-host @max-xl:pe-10" : undefined}>
                  <th scope="row" className="w-full font-normal">
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon aria-hidden className="size-5 shrink-0 text-primary" />
                      <span className="flex min-w-0 flex-col">
                        {course.published ? <Link href={previewHref(course.id, l.id)} className="row-link font-semibold">{name}</Link> : <span className="font-semibold">{name}</span>}
                        <span className="text-sm text-secondary">{[kind[l.kind], l.minutes ? length(l.minutes, "en") : null].filter(Boolean).join(", ")}</span>
                      </span>
                    </span>
                  </th>
                  {course.assigned > 0 && <td className="whitespace-nowrap tabular-nums">{t.done(l.done, course.assigned)}</td>}
                  {course.published && <td aria-hidden className="w-px @max-xl:absolute @max-xl:top-1/2 @max-xl:right-4 @max-xl:-translate-y-1/2 @max-xl:p-0"><ChevronRight className="size-4 text-secondary" /></td>}
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </RecordSection>
  );
}

function WhoTakesIt({ course, canEdit }: { course: PlatformCourseDetail; canEdit: boolean }) {
  const { reach } = course;
  const chosen = course.agencies.filter((a) => reach.agencyIds.includes(a.tenant.id));
  const rows = [
    { label: t.agencies, value: reach.allAgencies ? t.everyAgencyNew : chosen.map((a) => a.tenant.name).join(", ") || t.noAgency },
    { label: t.staff, value: reach.staffRoles.map((r) => terms("en").staffRole[r]).join(", ") || t.agencyDecides },
  ];
  return (
    <RecordSection id="who" title={t.who} action={canEdit && <EditReach courseId={course.id} title={course.title.en} reach={reach} agencies={course.agencies.map((a) => a.tenant)} />}>
      <CardBody>
        <MetadataList layout="stack">
          {rows.map((r) => (
            <MetadataItem key={r.label} label={r.label}>{r.value}</MetadataItem>
          ))}
        </MetadataList>
      </CardBody>
    </RecordSection>
  );
}
