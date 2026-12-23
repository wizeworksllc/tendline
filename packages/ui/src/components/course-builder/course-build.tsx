"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Alert, AlertContent, AlertTitle, Breadcrumb, Button, Card, CardBody, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { COURSE_LIMITS as L, LESSON_KINDS, type CourseEditor, type EditorLesson, type LessonKind } from "@tendline/contracts";
import { courseBuilderWords, localize } from "@tendline/i18n";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronRight, CircleAlert, CircleCheck, Ellipsis, Eye, GraduationCap } from "../../icons";
import { PageHeader } from "../page-header/page-header";
import { AboutDialog } from "./about-dialog";
import { lessonHref, previewHref, type BuilderApp } from "./app";
import { CourseBadge, LessonBadge, LESSON_ICON } from "./badges";
import { CourseMenu } from "./course-menu";
import { gapLine, lessonLine, nameOf, sizeLine, type GapLine } from "./lines";
import { RemoveLesson } from "./remove-lesson";
import { percentOf, useUploads, type Upload } from "./upload-manager";
import { useWatchVideos } from "./watch-videos";

interface BuildProps {
  course: CourseEditor;
  app: BuilderApp;
}

/** This tab's own upload for the lesson, when one is sending now. */
const sending = (u: Upload | undefined) => (u && !u.problem ? percentOf(u) : undefined);

/** One lesson: its kind, name and state, and its place in the order. The row opens it. */
function LessonRow({ course, app, lesson, n, pending, move, remove }: BuildProps & { lesson: EditorLesson; n: number; pending: boolean; move: (by: 1 | -1) => void; remove: () => void }) {
  const { lang, linkAs: Link } = app;
  const w = courseBuilderWords(lang);
  const t = w.build;
  const Icon = LESSON_ICON[lesson.kind];
  const name = nameOf(lesson, lang);
  const first = n === 1;
  const last = n === course.lessons.length;
  const locked = course.status === "retired";
  return (
    <li className={`flex items-center gap-3.5 border-t border-base-300 px-4 py-3.5 sm:px-5 ${locked ? "" : "row-link-host"}`}>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-field bg-primary/10 text-primary">
        <Icon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1 @xl:flex-row @xl:items-center @xl:gap-4">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {locked ? (
            <span className="font-semibold">{t.name(n, name)}</span>
          ) : (
            <Link href={lessonHref(course.id, lesson.id)} className="link link-hover row-link font-semibold text-base-content">
              {t.name(n, name)}
            </Link>
          )}
          <span className="text-sm text-secondary">{lessonLine(lesson, lang)}</span>
        </span>
        <span className="@xl:w-32 @xl:shrink-0">
          <LessonBadge readiness={lesson.readiness} lang={lang} />
        </span>
      </span>
      {!locked && (
        <>
          <span className="row-link-over hidden shrink-0 gap-1 @xl:flex">
            <Button type="button" size="sm" variant="ghost" shape="square" aria-label={t.moveUp(name)} disabled={first || pending} onClick={() => move(-1)}>
              <ArrowUp aria-hidden />
            </Button>
            <Button type="button" size="sm" variant="ghost" shape="square" aria-label={t.moveDown(name)} disabled={last || pending} onClick={() => move(1)}>
              <ArrowDown aria-hidden />
            </Button>
          </span>
          <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-secondary @xl:block" />
          {/* A narrow card: the arrows do not fit, so the same steps are in a menu. */}
          <span className="row-link-over shrink-0 @xl:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger>
                <Button type="button" variant="ghost" shape="square" aria-label={t.moreFor(name)}>
                  <Ellipsis aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {!first && <DropdownMenuItem onClick={() => move(-1)}>{t.up}</DropdownMenuItem>}
                {!last && <DropdownMenuItem onClick={() => move(1)}>{t.down}</DropdownMenuItem>}
                <DropdownMenuItem className="text-error" onClick={remove}>
                  {t.remove}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        </>
      )}
    </li>
  );
}

function AddLesson({ course, app, pending, add }: BuildProps & { pending: boolean; add: (kind: LessonKind) => void }) {
  const t = courseBuilderWords(app.lang).build;
  return (
    <div role="group" aria-labelledby="add-lesson" className="flex flex-col gap-2 border-t border-base-300 px-4 py-3.5 sm:px-5 @xl:flex-row @xl:items-center @xl:gap-3">
      <span id="add-lesson" className="text-sm text-secondary">{t.add}</span>
      <div className="flex gap-2 max-sm:*:min-h-11 max-sm:*:flex-1">
        {LESSON_KINDS.map((k) => {
          const Icon = LESSON_ICON[k];
          return (
            <Button key={k} type="button" size="sm" disabled={pending || course.lessons.length >= L.lessons} aria-label={t.addKind[k]} onClick={() => add(k)}>
              <Icon aria-hidden />
              {k === "page" ? (
                <>
                  <span className="sm:hidden">{t.addShort}</span>
                  <span className="max-sm:hidden">{t.addKind[k]}</span>
                </>
              ) : (
                t.addKind[k]
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function Gaps({ title, gaps, course, app, editAbout }: BuildProps & { title: string; gaps: GapLine[]; editAbout: () => void }) {
  const { linkAs: Link } = app;
  if (!gaps.length) return null;
  return (
    <section aria-label={title}>
      <div className="border-t border-base-300 bg-base-200 px-5 py-2"><Heading level={3} size={6}>{title}</Heading></div>
      <ul>
        {gaps.map((g) => (
          <li key={g.key} className="flex items-start gap-2.5 border-t border-base-300 px-5 py-2.5">
            {g.must ? <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-error" /> : <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{g.title}</span>
              {g.text && <span className="text-sm text-secondary">{g.text}</span>}
            </span>
            {g.action &&
              (g.lessonId ? (
                <Link href={lessonHref(course.id, g.lessonId)} className="link link-hover shrink-0 font-semibold text-primary" aria-label={`${g.action}: ${g.title}`}>
                  {g.action}
                </Link>
              ) : (
                <button type="button" onClick={editAbout} className="link link-hover shrink-0 font-semibold text-primary" aria-label={`${g.action}: ${g.title}`}>
                  {g.action}
                </button>
              ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

function BeforePublish({ course, app, uploads, editAbout }: BuildProps & { uploads: ReadonlyMap<string, Upload>; editAbout: () => void }) {
  const t = courseBuilderWords(app.lang).build;
  const lines = course.gaps.map((g) => {
    const mine = sending(uploads.get(g.lessonId ?? ""));
    return gapLine(g, app.lang, mine ?? g.percent, mine !== undefined);
  });
  const must = lines.filter((g) => g.must);
  return (
    <Card className="overflow-hidden">
      <CardBody className="gap-3 p-4 sm:px-5">
        <Heading level={2} size={5}>{t.before}</Heading>
        {!must.length && (
          <p className="flex items-start gap-2.5">
            <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
            <span className="flex flex-col gap-0.5">
              <span className="font-semibold">{t.ready}</span>
              <span className="text-sm text-secondary">{t.readyText}</span>
            </span>
          </p>
        )}
      </CardBody>
      <Gaps title={t.must} gaps={must} course={course} app={app} editAbout={editAbout} />
      <Gaps title={t.canWait} gaps={lines.filter((g) => !g.must)} course={course} app={app} editAbout={editAbout} />
    </Card>
  );
}

function About({ course, app, edit }: BuildProps & { edit: (() => void) | null }) {
  const t = courseBuilderWords(app.lang).build;
  const rows: [string, string | undefined][] = [
    [t.aboutLabel, course.summary.en],
    [t.nameEs, course.title.es],
    [t.atEnd, t.certificate],
  ];
  return (
    <Card>
      <CardBody className="gap-1 p-4 sm:px-5">
        <div className="flex items-center justify-between gap-3 pb-2">
          <Heading level={2} size={5}>{t.about}</Heading>
          {edit && (
            <Button type="button" size="sm" className="max-sm:min-h-11" onClick={edit}>
              {t.edit}
            </Button>
          )}
        </div>
        <dl>
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5 border-t border-base-300 py-2.5">
              <dt className="text-sm text-secondary">{label}</dt>
              <dd className={value ? "" : "text-secondary"}>{value ?? t.notWritten}</dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}

/**
 * LMS-05, LMS-08 (D-118): a course being written: its lessons in order, what is missing
 * before it can go out, and its own words (OTrnBuild, OTrnTablet, OTrnPhoneBuild). The
 * office and the console draw the same page; `publish` is the app's own button and dialog.
 */
export function CourseBuild({ course, app, publish }: BuildProps & { publish: ReactNode }) {
  const { lang, linkAs: Link, go, refresh, actions } = app;
  const w = courseBuilderWords(lang);
  const t = w.build;
  const [aboutOpen, setAboutOpen] = useState(false);
  const [removing, setRemoving] = useState<EditorLesson | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const uploads = useUploads();
  useWatchVideos(course, refresh);

  const title = localize(course.title, lang);
  const retired = course.status === "retired";
  const run = (step: () => Promise<string | null>) =>
    start(async () => {
      const refused = await step();
      setError(refused);
      if (!refused) refresh();
    });
  const add = (kind: LessonKind) =>
    start(async () => {
      const made = await actions.add(course.id, kind);
      if (made.ok) go(lessonHref(course.id, made.value.id));
      else setError(made.error);
    });
  const editAbout = () => setAboutOpen(true);

  return (
    <div className="@container flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Breadcrumb>
          <li><Link href="/training">{w.training}</Link></li>
          <li><span aria-current="page">{title}</span></li>
        </Breadcrumb>
        <PageHeader
          title={title}
          badge={<CourseBadge status={course.status} lang={lang} />}
          description={retired ? t.retiredNote : sizeLine(course, lang)}
          actions={
            <>
              <Link href={previewHref(course.id)} className="btn">
                <Eye aria-hidden />
                {t.preview}
              </Link>
              {retired ? (
                <Button type="button" color="primary" loading={pending} onClick={() => run(() => actions.restore(course.id))}>
                  {t.restore}
                </Button>
              ) : (
                publish
              )}
              <CourseMenu course={course} app={app} />
            </>
          }
        />
      </div>

      {error && (
        <Alert color="error" variant="soft" role="alert">
          <CircleAlert aria-hidden />
          <AlertContent>
            <AlertTitle>{error}</AlertTitle>
          </AlertContent>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-5 @4xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
        <Card className="@container overflow-hidden">
          <CardBody className="gap-1 p-4 sm:px-5">
            <Heading level={2} size={5}>{t.lessons}</Heading>
            <p className="text-sm text-secondary">{t.order}</p>
          </CardBody>
          {course.lessons.length ? (
            <ol aria-label={t.lessons}>
              {course.lessons.map((l, i) => (
                <LessonRow
                  key={l.id}
                  course={course}
                  app={app}
                  // This tab knows its own upload before the server does.
                  lesson={uploads.has(l.id) && !uploads.get(l.id)!.problem ? { ...l, readiness: "uploading" } : l}
                  n={i + 1}
                  pending={pending}
                  move={(by) => run(() => actions.move(course.id, l.id, by))}
                  remove={() => setRemoving(l)}
                />
              ))}
            </ol>
          ) : (
            <CardBody className="border-t border-base-300">
              <EmptyState icon={<GraduationCap aria-hidden />} title={t.empty} description={t.emptyText} />
            </CardBody>
          )}
          {!retired && <AddLesson course={course} app={app} pending={pending} add={add} />}
        </Card>

        {/* Beside the lessons when there is room, side by side under them on a tablet, one after the other on a phone. */}
        <div className="grid grid-cols-1 items-start gap-5 @2xl:grid-cols-2 @4xl:grid-cols-1">
          {!retired && <BeforePublish course={course} app={app} uploads={uploads} editAbout={editAbout} />}
          <About course={course} app={app} edit={retired ? null : editAbout} />
        </div>
      </div>

      <AboutDialog course={course} app={app} open={aboutOpen} onOpenChange={setAboutOpen} />
      <RemoveLesson course={course} lesson={removing} app={app} onClose={() => setRemoving(null)} onRemoved={refresh} />
    </div>
  );
}
