"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Badge,
  Breadcrumb,
  Button,
  Card,
  CardBody,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  Heading,
  Tabs,
  TabsList,
  TabsTab,
  Textarea,
} from "@wizeworks/silicaui-react";
import { COURSE_LIMITS as L, type CaptionLanguage, type ContentWarning, type CourseEditor, type EditorLesson } from "@tendline/contracts";
import { courseBuilderWords, localize, type Lang } from "@tendline/i18n";
import { Check, ChevronLeft, CircleAlert, Eye } from "../../icons";
import { guardAppUpdated } from "../app-updated/app-updated";
import { askBeforeLeaving } from "../auth/leave-guard";
import { FieldMessage } from "../field-message/field-message";
import { MoreMenu } from "../more-menu/more-menu";
import { PageHeader } from "../page-header/page-header";
import { draftBase, editHref, lessonHref, previewHref, type BuilderApp } from "./app";
import { BlockEditor } from "./block-editor";
import { formOf, inputOf, problemsOf, spanishWritten, withSpanish, type LessonForm, type Problems } from "./draft";
import { keepForm, keptForm } from "./kept-form";
import { CaptionsCard, DocumentCard, VideoCard } from "./lesson-file";
import { LessonPreview } from "./lesson-preview";
import { nameOf } from "./lines";
import { QuizEditor } from "./quiz-editor";
import { RemoveLesson } from "./remove-lesson";
import { useUploads } from "./upload-manager";
import { useWatchVideos } from "./watch-videos";

interface FormProps {
  form: LessonForm;
  setForm: (change: (form: LessonForm) => LessonForm) => void;
  writing: CaptionLanguage;
  lang: Lang;
  problems: Problems;
}

/** The lesson's name and, for a video or a PDF, what it is about. */
function NameFields({ kind, form, setForm, writing, lang, problems }: FormProps & { kind: EditorLesson["kind"] }) {
  const w = courseBuilderWords(lang);
  const t = w.lesson;
  const at = (name: string) => problems[name]?.text;
  const status = (name: string) => (at(name) ? { status: "error" as const } : {});
  const wrong = (name: string) => ({ "aria-invalid": Boolean(at(name)), ...(at(name) ? { "data-problem": "" } : {}) });
  const spanish = writing === "es";
  return (
    <>
      <Field {...status(`title.${writing}`)}>
        <FieldLabel>{t.name}</FieldLabel>
        <FieldControl
          render={<input className="input" />}
          lang={writing}
          value={form.title[writing]}
          maxLength={L.name}
          autoComplete="off"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, title: { ...f.title, [writing]: e.target.value } }))}
          {...wrong(`title.${writing}`)}
        />
        {spanish && form.title.en && <FieldDescription>{t.inEnglish(form.title.en)}</FieldDescription>}
        <FieldMessage>{at(`title.${writing}`)}</FieldMessage>
      </Field>
      {kind !== "page" && (
        <Field {...status(`summary.${writing}`)}>
          <FieldLabel>
            {t.about} <span className="font-normal text-secondary">{w.optional}</span>
          </FieldLabel>
          <FieldControl
            render={<Textarea rows={2} className="field-sizing-content" />}
            lang={writing}
            value={form.summary[writing]}
            maxLength={L.about}
            onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, summary: { ...f.summary, [writing]: e.target.value } }))}
            {...wrong(`summary.${writing}`)}
          />
          {spanish && form.summary.en && <FieldDescription>{t.inEnglish(form.summary.en)}</FieldDescription>}
          <FieldMessage>{at(`summary.${writing}`)}</FieldMessage>
        </Field>
      )}
      {kind === "document" && !spanish && (
        <Field {...status("minutes")} className="max-w-48">
          <FieldLabel>
            {t.minutes} <span className="font-normal text-secondary">{w.optional}</span>
          </FieldLabel>
          <FieldControl
            render={<input className="input" />}
            inputMode="numeric"
            value={form.minutes}
            maxLength={3}
            autoComplete="off"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, minutes: e.target.value }))}
            {...wrong("minutes")}
          />
          <FieldDescription>{t.minutesHint}</FieldDescription>
          <FieldMessage>{at("minutes")}</FieldMessage>
        </Field>
      )}
    </>
  );
}

/** The two languages. The whole form follows the tab: the words, the questions and the preview. */
function LanguageTabs({ writing, setWriting, spanish, lang }: { writing: CaptionLanguage; setWriting: (next: CaptionLanguage) => void; spanish: boolean; lang: Lang }) {
  const t = courseBuilderWords(lang).lesson;
  return (
    <Tabs value={writing} onValueChange={(v) => setWriting(v === "es" ? "es" : "en")}>
      <TabsList aria-label={t.language}>
        <TabsTab value="en">{t.english}</TabsTab>
        <TabsTab value="es" className="inline-flex items-center gap-1.5">
          {t.spanish}
          {!spanish && (
            <Badge size="sm" variant="soft" color="warning">
              {t.notWritten}
            </Badge>
          )}
        </TabsTab>
      </TabsList>
    </Tabs>
  );
}

function Notices({ error, warnings, lang }: { error: string | null; warnings: ContentWarning[]; lang: Lang }) {
  const t = courseBuilderWords(lang).lesson;
  return (
    <>
      {error && (
        <Alert color="error" variant="soft" role="alert">
          <CircleAlert aria-hidden />
          <AlertContent>
            <AlertTitle>{t.notSaved}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {warnings.length > 0 && (
        <Alert color="warning" variant="soft" role="alert">
          <CircleAlert aria-hidden />
          <AlertContent>
            <AlertTitle>{t.mayName}</AlertTitle>
            <AlertDescription>
              {warnings.map((x) => `${x.kind === "name" ? t.clientName : t.clientId}: ${x.text}`).join(" · ")}. {t.takeOut}
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}
    </>
  );
}

/** The form's words, what is saved of them, and what is wrong with them. */
function useLessonForm(lesson: EditorLesson, courseId: string, app: BuilderApp) {
  const t = courseBuilderWords(app.lang).lesson;
  const [form, setFormState] = useState(() => formOf(lesson));
  const [saved, setSaved] = useState(() => JSON.stringify(inputOf(formOf(lesson), lesson.kind)));
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<ContentWarning[]>([]);
  const [justSaved, setJustSaved] = useState(false);
  const input = useMemo(() => inputOf(form, lesson.kind), [form, lesson.kind]);
  const now = JSON.stringify(input);
  const dirty = now !== saved;

  // Words typed before a page move or a reload come back once the page is in the browser.
  const start = useRef(saved);
  useEffect(() => {
    const kept = keptForm(lesson.id, start.current);
    if (kept) setFormState(kept);
  }, [lesson.id]);
  useEffect(() => {
    if (!dirty) return keepForm(lesson.id, saved, null);
    keepForm(lesson.id, saved, form);
    return askBeforeLeaving();
  }, [dirty, form, lesson.id, saved]);

  const setForm = useCallback((change: (f: LessonForm) => LessonForm) => {
    setJustSaved(false);
    setFormState(change);
  }, []);

  /** Saves what changed. False when it did not save, with why on the page. */
  const save = async (): Promise<{ ok: boolean; problems: Problems }> => {
    const wrong = problemsOf(form, lesson.kind, t);
    setProblems(wrong);
    setWarnings([]);
    if (Object.keys(wrong).length) {
      setError(t.fixFirst);
      return { ok: false, problems: wrong };
    }
    setError(null);
    try {
      const done = await app.actions.save(courseId, lesson.id, input);
      if (!done.ok) {
        setError(done.error);
        return { ok: false, problems: {} };
      }
      setSaved(now);
      keepForm(lesson.id, now, null);
      setWarnings(done.value.warnings);
      setJustSaved(true);
      return { ok: true, problems: {} };
    } catch (e) {
      if (guardAppUpdated(e)) return { ok: false, problems: {} };
      // No connection: the words stay in the form, and saving can be tried again.
      if (!(e instanceof TypeError)) throw e;
      setError(courseBuilderWords(app.lang).tryAgain);
      return { ok: false, problems: {} };
    }
  };
  return { form, setForm, problems, error, warnings, dirty, justSaved, save };
}

/**
 * LMS-05 to LMS-07 (D-118): one lesson being written, in the office app and the console:
 * a video, a written page or a PDF, its words in English and Spanish, and its questions
 * (OTrnWrite, OTrnUpload, OTrnVideo, OTrnPhoneWrite).
 */
export function LessonEditor({ course, lessonId, app }: { course: CourseEditor; lessonId: string; app: BuilderApp }) {
  const { lang, go, refresh, linkAs: Link } = app;
  const w = courseBuilderWords(lang);
  const t = w.lesson;
  const at = course.lessons.findIndex((l) => l.id === lessonId);
  const lesson = course.lessons[at]!;
  const page = lesson.kind === "page";
  const { form, setForm, problems, error, warnings, dirty, justSaved, save } = useLessonForm(lesson, course.id, app);
  const [writing, setWritingState] = useState<CaptionLanguage>("en");
  const [removing, setRemoving] = useState(false);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const upload = useUploads().get(lesson.id);
  useWatchVideos(course, refresh);

  const setWriting = (next: CaptionLanguage) => {
    if (next === "es" && page) setForm(withSpanish);
    setWritingState(next);
  };
  /** Saves, then goes on. What is wrong takes the focus, on its own language tab. */
  const saveThen = (href: string | null) =>
    start(async () => {
      if (href && !dirty) return go(href);
      const done = await save();
      if (done.ok) return href ? go(href) : refresh();
      const first = Object.values(done.problems)[0];
      if (!first) return;
      setWritingState(first.lang);
      requestAnimationFrame(() => {
        const field = box.current?.querySelector<HTMLElement>("[data-problem]");
        const control = field?.matches("input, textarea") ? field : field?.querySelector<HTMLElement>("[role=textbox]");
        control?.focus();
      });
    });

  const before = course.lessons[at - 1];
  const after = course.lessons[at + 1];
  const picture = (fileId: string) => `${draftBase(course.id)}/files/${fileId}/content`;
  const fields = { form, setForm, writing, lang, problems };
  const file = { course: { id: course.id, title: course.title }, lesson, lang, draftBase: draftBase(course.id), refresh };
  const status = dirty ? t.unsaved : justSaved ? t.saved : null;
  const name = (writing === "es" && form.title.es.trim()) || form.title.en.trim() || nameOf(lesson, lang);

  const words = (
    <Card>
      <CardBody className="gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Heading level={2} size={5}>{t.theLesson}</Heading>
          <LanguageTabs writing={writing} setWriting={setWriting} spanish={spanishWritten(form, lesson.kind)} lang={lang} />
        </div>
        <NameFields {...fields} kind={lesson.kind} />
        {page && <BlockEditor {...fields} picture={picture} uploadTo={`${draftBase(course.id)}/lessons/${lesson.id}/media`} />}
        {page && <p className="text-sm text-secondary">{t.consentWords}</p>}
      </CardBody>
    </Card>
  );
  const quiz = <QuizEditor {...fields} whileUploading={!!upload && !upload.problem} />;
  const saveButton = (
    <Button type="button" color="primary" loading={pending} onClick={() => saveThen(null)}>
      <Check aria-hidden />
      {t.save}
    </Button>
  );

  return (
    <div ref={box} className="@container flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Breadcrumb>
          <li><Link href="/training">{w.training}</Link></li>
          <li><Link href={editHref(course.id)}>{localize(course.title, lang)}</Link></li>
          <li><span aria-current="page">{t.crumb(at + 1)}</span></li>
        </Breadcrumb>
        <PageHeader
          title={name}
          description={
            <>
              {t.place(at + 1, course.lessons.length, w.kind[lesson.kind])} <span aria-live="polite">{status}</span>
            </>
          }
          actions={
            <>
              {before && (
                <Button type="button" disabled={pending} onClick={() => saveThen(lessonHref(course.id, before.id))}>
                  <ChevronLeft aria-hidden />
                  {t.previous}
                </Button>
              )}
              <Button type="button" disabled={pending} onClick={() => saveThen(after ? lessonHref(course.id, after.id) : editHref(course.id))}>
                {after ? t.next : t.back}
              </Button>
              <div className="contents max-sm:hidden">{saveButton}</div>
              <MoreMenu label={w.more} items={[{ label: w.build.remove, danger: true, onSelect: () => setRemoving(true) }]} />
            </>
          }
        />
      </div>

      <Notices error={error} warnings={warnings} lang={lang} />

      {page ? (
        <div className="grid grid-cols-1 items-start gap-page @3xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            {words}
            {quiz}
          </div>
          {/* Beside the form when there is room; a narrow page has the Preview button instead. */}
          <div className="hidden @3xl:sticky @3xl:top-6 @3xl:block">
            <LessonPreview form={form} writing={writing} lang={lang} place={{ n: at + 1, total: course.lessons.length }} picture={picture} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-page @3xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            {lesson.kind === "video" ? <VideoCard {...file} /> : <DocumentCard {...file} />}
            {lesson.kind === "video" && <CaptionsCard {...file} />}
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            {words}
            {quiz}
          </div>
        </div>
      )}

      {/* A long narrow page: Save is where the writing ends too. */}
      <div className="flex gap-2 max-sm:*:min-h-11 max-sm:*:flex-1 @3xl:hidden">
        <Button type="button" disabled={pending} onClick={() => saveThen(previewHref(course.id, lesson.id))}>
          <Eye aria-hidden />
          {w.build.preview}
        </Button>
        {saveButton}
      </div>
      <RemoveLesson course={course} lesson={removing ? lesson : null} app={app} onClose={() => setRemoving(false)} onRemoved={() => (keepForm(lesson.id, "", null), go(editHref(course.id)))} />
    </div>
  );
}
