import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert, Breadcrumb, Card, CardBody, EmptyState, Heading, Progress, Table } from "@wizeworks/silicaui-react";
import type { PlatformCourseDetail } from "@tendline/contracts";
import { consoleWords, courseBuilderWords, terms } from "@tendline/i18n";
import { CourseBadge, LESSON_ICON, editHref, previewHref } from "@tendline/ui/course-builder";
import { length, longLength } from "@tendline/ui/course-builder/lines";
import { Building2, ChevronRight, Clock, Eye, Info, Pencil } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { Pager } from "@/components/pager";
import { currentOperator } from "@/lib/api";
import { clock } from "@/lib/format";
import { AgencyButton, EditReach, LiveMenu, PutBack } from "../builder";
import { getCourse } from "../data";

const t = consoleWords.training;

export const metadata: Metadata = { title: t.courseTitle };

/** Agencies shown before "See all" (D-62), and on each page after it. */
const SHORT = 3;
const PER_PAGE = 25;

/** LMS-10, LMS-11: one Tendline course: which agencies have it, how far their people are, and who takes it (OTrnConOne). */
export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ all?: string; page?: string }> }) {
  const [{ id }, { all, page }, me] = await Promise.all([params, searchParams, currentOperator()]);
  const course = await getCourse(id);
  if (!course) notFound();
  const isAdmin = me?.roles.includes("platform_admin") ?? false;
  if (!course.published && isAdmin) redirect(editHref(id));
  const retired = course.status === "retired";
  const about = course.summary?.en;
  const minutes = course.lessons.reduce((n, l) => n + (l.minutes ?? 0), 0);
  const size = t.size(course.lessons.length, longLength(minutes, "en"));
  const canSend = isAdmin && course.published && !retired;

  return (
    <article className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Breadcrumb>
          <li><Link href="/training">{t.title}</Link></li>
          <li><span aria-current="page">{course.title.en}</span></li>
        </Breadcrumb>
        <PageHeader
          title={course.title.en}
          badge={(retired || !course.published) && <CourseBadge status={course.status} lang="en" />}
          description={[about && (/[.!?]$/.test(about) ? about : `${about}.`), size].filter(Boolean).join(" ")}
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
      </div>

      <Notice course={course} retired={retired} isAdmin={isAdmin} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Agencies course={course} canSend={canSend} all={all === "1"} page={Math.max(1, Number(page) || 1)} />
        <div className="grid grid-cols-1 items-start gap-5 sm:max-lg:grid-cols-2">
          <Lessons course={course} />
          <WhoTakesIt course={course} canEdit={canSend} />
        </div>
      </div>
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
    <Alert color="info" variant="soft" className="flex-wrap items-center gap-x-3 gap-y-2">
      <Icon aria-hidden className="size-5 shrink-0" />
      <span className="min-w-0 flex-1 basis-64">
        <strong className="font-semibold">{line.title}</strong> {line.text}
      </span>
      {course.status === "changed" && isAdmin && (
        <Link href={editHref(course.id)} className="link link-primary font-semibold">
          {t.review}
        </Link>
      )}
    </Alert>
  );
}

async function Agencies({ course, canSend, all, page }: { course: PlatformCourseDetail; canSend: boolean; all: boolean; page: number }) {
  const c = await clock();
  const count = course.agencies.length;
  const at = Math.min(page, Math.max(1, Math.ceil(count / PER_PAGE)));
  const shown = all ? course.agencies.slice((at - 1) * PER_PAGE, at * PER_PAGE) : course.agencies.slice(0, SHORT);
  return (
    <Card className="card-table @container min-w-0">
      <CardBody className="gap-1 pb-0">
        <Heading level={2} size={5}>{t.agencies}</Heading>
        <p className="text-sm text-secondary">{t.haveIt(course.agencies.filter((a) => a.sent).length, count, course.reach.allAgencies && course.published)}</p>
      </CardBody>
      {count ? (
        <Table size="sm" stack="xl">
          <caption className="sr-only">{t.agencies}</caption>
          <thead>
            <tr>
              <th scope="col">{t.agency}</th>
              <th scope="col">{t.sent}</th>
              <th scope="col">{t.finished}</th>
              {canSend && <th scope="col"><span className="sr-only">{t.actions}</span></th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((a) => (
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
      ) : (
        <CardBody>
          <EmptyState icon={<Building2 aria-hidden />} title={t.noAgencies} description={t.noAgenciesText} />
        </CardBody>
      )}
      <CardBody className="gap-3 border-t border-base-300 py-3">
        {all && <Pager page={at} pageSize={PER_PAGE} total={count} />}
        {count > SHORT && (
          <Link href={all ? `/training/${course.id}` : `/training/${course.id}?all=1`} scroll={false} className="link link-primary w-fit font-semibold">
            {all ? t.seeFewer : t.seeAll(count)}
          </Link>
        )}
        <p className="text-sm text-secondary">{t.countsOnly}</p>
      </CardBody>
    </Card>
  );
}

function Lessons({ course }: { course: PlatformCourseDetail }) {
  const kind = courseBuilderWords("en").kind;
  return (
    <Card className="overflow-hidden">
      <CardBody className="gap-1 p-4 sm:px-5">
        <Heading level={2} size={5}>{t.lessons}</Heading>
        <p className="text-sm text-secondary">{t.lessonsText}</p>
      </CardBody>
      <ol>
        {course.lessons.map((l) => {
          const Icon = LESSON_ICON[l.kind];
          const name = t.lessonName(l.position, l.title.en);
          return (
            <li key={l.id} className={`flex items-center gap-3 border-t border-base-300 px-4 py-3 sm:px-5 ${course.published ? "row-link-host" : ""}`}>
              <Icon aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                {course.published ? (
                  <Link href={previewHref(course.id, l.id)} className="link link-hover row-link font-semibold">
                    {name}
                  </Link>
                ) : (
                  <span className="font-semibold">{name}</span>
                )}
                <span className="text-sm text-secondary">
                  {[kind[l.kind], l.minutes ? length(l.minutes, "en") : null, course.assigned ? t.done(l.done, course.assigned) : null].filter(Boolean).join(", ")}
                </span>
              </span>
              {course.published && <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />}
            </li>
          );
        })}
      </ol>
    </Card>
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
    <Card>
      <CardBody className="gap-1 p-4 sm:px-5">
        <div className="flex items-center justify-between gap-3 pb-2">
          <Heading level={2} size={5}>{t.who}</Heading>
          {canEdit && <EditReach courseId={course.id} title={course.title.en} reach={reach} agencies={course.agencies.map((a) => a.tenant)} />}
        </div>
        <dl>
          {rows.map((r) => (
            <div key={r.label} className="flex flex-col gap-0.5 border-t border-base-300 py-2.5">
              <dt className="text-sm text-secondary">{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}
