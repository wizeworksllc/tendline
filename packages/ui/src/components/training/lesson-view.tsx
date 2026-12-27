"use client";
import { PageNote } from "../page-note/page-note";
import { useEffect, useRef, useState, useTransition, type ElementType } from "react";
import { AlertContent, AlertDescription, AlertTitle, Button, Card, CardBody, FieldStatus, Heading, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import type { PortalLesson, PortalLessonResult } from "@tendline/contracts";
import { LOCALES, localize, portalWords, type Lang } from "@tendline/i18n";
import { CircleCheck, Download, ExternalLink, FileText, Lock } from "../../icons";
import { ContentBody } from "../content/content-body";

/** A video watched to the end in this tab: its questions stay open on reload. */
const watchedKey = (id: string) => `tendline.lesson-watched.${id}`;

export interface LessonViewProps {
  lang: Lang;
  enrollmentId: string;
  lesson: PortalLesson;
  next: { id: string; open: boolean } | null;
  doneOn: string | null;
  /** Where this app shows a course ("/training") and serves lesson files ("/lessons"). */
  courseBase: string;
  lessonBase: string;
  /** The app's link (next/link), so the way on is a client-side move. */
  linkAs?: ElementType;
  /** Sends the answers: the API's result, or its message when it refuses. */
  finish: (enrollmentId: string, lessonId: string, answers: number[]) => Promise<PortalLessonResult | { error: string }>;
  /** Moves to a page after a lesson is done, and loads it fresh. */
  go: (href: string, replace: boolean) => void;
  /** LMS-08: someone looking at the lesson before people get it. Its questions are open at once, nothing is sent, and this is said when they are answered. */
  preview?: string;
  children: React.ReactNode;
}

/**
 * PORTAL-04, LMS-02: one lesson, in the family portal or the staff app. A video
 * plays with captions in each language it has; its questions open when it
 * ends, and every answer must be right. A written page (LMS-05) is on the screen
 * with its pictures. A PDF opens in a new tab. After either, the
 * person answers its questions, or, when it has none, says they read it. A lesson already done shows when, and the way on.
 */
export function LessonView({ lang, enrollmentId, lesson, next, doneOn, courseBase, lessonBase, linkAs, finish, go, preview, children }: LessonViewProps) {
  const Link: ElementType = linkAs ?? "a";
  const t = portalWords(lang);
  const [watched, setWatched] = useState(!!preview);
  const [looked, setLooked] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>(() => lesson.questions.map(() => null));
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [wrongCount, setWrongCount] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const quiz = useRef<HTMLDivElement>(null);
  const open = lesson.state === "open";
  const languageName = new Intl.DisplayNames([lang], { type: "language" });

  useEffect(() => {
    if (sessionStorage.getItem(watchedKey(lesson.id))) setWatched(true);
  }, [lesson.id]);

  const ended = () => {
    sessionStorage.setItem(watchedKey(lesson.id), "1");
    setWatched(true);
  };

  const submit = (sent: number[]) => {
    if (preview) return setLooked(true);
    start(async () => {
      setFailure(null);
      const result = await finish(enrollmentId, lesson.id, sent);
      if ("error" in result) {
        setFailure(result.error);
        return;
      }
      if (!result.passed) {
        setErrors(Object.fromEntries(result.wrong.map((i) => [i, t.wrongAnswer])));
        setWrongCount(result.wrong.length);
        requestAnimationFrame(() => quiz.current?.querySelector<HTMLElement>(`[data-question="${result.wrong[0]}"]`)?.focus());
        return;
      }
      sessionStorage.removeItem(watchedKey(lesson.id));
      if (result.course.completedOn || !next) go(`${courseBase}/${enrollmentId}?lesson=${lesson.id}`, true);
      else go(`${courseBase}/${enrollmentId}?lesson=${next.id}&done=${lesson.id}`, false);
    });
  };

  const check = () => {
    const missing = answers.flatMap((a, i) => (a === null ? [i] : []));
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((i) => [i, t.pickAnswer])));
      setWrongCount(0);
      quiz.current?.querySelector<HTMLElement>(`[data-question="${missing[0]}"]`)?.focus();
      return;
    }
    submit(answers as number[]);
  };

  const fileUrl = `${lessonBase}/${lesson.id}/file`;
  const pageBlocks = lesson.kind === "page" ? (lang === "es" && lesson.body?.es) || lesson.body?.en || [] : [];
  const onlyEnglish = lang === "es" && (lesson.kind === "page" ? !lesson.body?.es : !lesson.title.es);

  return (
    <>
      {lesson.kind === "video" && (
        // Captions come from the lesson's own files; the default is the page's language when the video has it.
        <video
          controls
          playsInline
          preload="metadata"
          onEnded={ended}
          className="aspect-video w-full rounded-box bg-neutral"
          aria-label={localize(lesson.title, lang)}
        >
          <source src={fileUrl} />
          {lesson.captions.map((c) => (
            <track key={c} kind="captions" src={`${lessonBase}/${lesson.id}/captions/${c}`} srcLang={c} label={languageName.of(c) ?? c} default={c === lang} />
          ))}
          <p>
            {t.noVideo}{" "}
            <a href={fileUrl} download>
              {t.downloadVideo}
            </a>
          </p>
        </video>
      )}

      {children}

      {onlyEnglish && <p className="text-sm text-secondary">{t.onlyEnglish}</p>}

      {failure && (
        <PageNote color="error" role="alert">
          <AlertContent>
            <AlertTitle>{failure}</AlertTitle>
          </AlertContent>
        </PageNote>
      )}

      {lesson.kind === "page" && (
        <Card>
          <CardBody className="gap-4 px-4 py-4 md:px-6 md:py-5">
            <div lang={onlyEnglish ? "en" : lang}>
              <ContentBody blocks={pageBlocks} media={{ href: (id) => `${lessonBase}/${lesson.id}/media/${id}`, locale: LOCALES[lang] }} />
            </div>
            {open && !lesson.questions.length && (
              <div className="flex flex-col gap-3 border-t border-base-300 pt-3">
                <p className="text-sm text-secondary">{t.markPageReadLede}</p>
                <Button type="button" color="primary" className="w-full max-sm:min-h-11 md:w-auto md:self-start" loading={pending} onClick={() => submit([])}>
                  {t.markRead}
                </Button>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {lesson.kind === "document" && (
        <Card>
          <CardBody className="gap-3 px-4 py-3.5 md:px-5 md:py-4">
            <a href={fileUrl} target="_blank" rel="noopener" className="flex min-h-14 items-center gap-3 text-base-content no-underline">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-field bg-primary/10 text-primary">
                <FileText className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold text-primary">{t.openPdf}</span>
                <span className="text-sm text-secondary">{localize(lesson.title, lang)}.pdf</span>
              </span>
              <ExternalLink aria-hidden className="size-4.5 shrink-0" />
            </a>
            {open && lesson.questions.length > 0 && (
              // A PDF with questions: reading it is proved by the answers below, not by a button.
              <p className="border-t border-base-300 pt-3 text-sm text-secondary">{t.readThenAnswer}</p>
            )}
            {open && !lesson.questions.length && (
              <>
                <p className="border-t border-base-300 pt-3 text-sm text-secondary">{t.markReadLede}</p>
                {/* Inside the card: the normal button size, like other actions in a card. */}
                <Button type="button" color="primary" className="w-full max-sm:min-h-11 md:w-auto md:self-start" loading={pending} onClick={() => submit([])}>
                  {t.markRead}
                </Button>
              </>
            )}
          </CardBody>
        </Card>
      )}

      {lesson.kind === "video" && open && !watched && (
        <p className="flex items-center gap-2 text-sm text-secondary">
          <Lock aria-hidden className="size-4 shrink-0" />
          {lesson.questions.length ? t.questionsLocked : t.watchIt}
        </p>
      )}

      {lesson.kind === "video" && open && watched && !lesson.questions.length && (
        <Button type="button" color="primary" size="lg" className="w-full md:w-auto md:self-start md:px-8" loading={pending} onClick={() => submit([])}>
          {t.finishLesson}
        </Button>
      )}

      {open && lesson.questions.length > 0 && (lesson.kind !== "video" || watched) && (
        <Card>
          <CardBody className="gap-4 px-4 py-4 md:gap-5 md:px-6 md:py-5">
            <div ref={quiz} className="contents">
            <div className="flex flex-col gap-1">
              <Heading level={2} size={6}>
                {t.questionsTitle}
              </Heading>
              <p className="text-sm text-secondary">{t.questionsLede}</p>
            </div>
            {wrongCount > 0 && (
              <PageNote color="warning" role="alert">
                <AlertContent>
                  <AlertTitle>{t.notQuite(wrongCount)}</AlertTitle>
                  <AlertDescription>{lesson.kind === "video" ? t.tryWrong(lesson.questions.length) : t.tryWrongRead(lesson.questions.length)}</AlertDescription>
                </AlertContent>
              </PageNote>
            )}
            {lesson.questions.map((q, i) => (
              <fieldset
                key={i}
                data-question={i}
                tabIndex={-1}
                aria-describedby={errors[i] ? `q${i}-error` : undefined}
                className="flex flex-col gap-2 border-t border-base-300 pt-4 first-of-type:border-t-0 first-of-type:pt-0 focus:outline-none"
              >
                <legend className="mb-1 flex flex-col gap-0.5">
                  <span className="text-sm text-secondary">{t.questionN(i + 1, lesson.questions.length)}</span>
                  <span className="font-semibold">{localize(q.question, lang)}</span>
                </legend>
                <RadioGroup
                  name={`q${i}`}
                  color={errors[i] ? "error" : "primary"}
                  value={answers[i] === null ? "" : String(answers[i])}
                  onValueChange={(v) => {
                    setAnswers((a) => a.map((x, k) => (k === i ? Number(v) : x)));
                    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => Number(k) !== i)));
                  }}
                  className="gap-1"
                >
                  {q.choices.map((c, k) => (
                    <RadioOption key={k} value={String(k)} className="min-h-11">
                      {localize(c, lang)}
                    </RadioOption>
                  ))}
                </RadioGroup>
                {errors[i] && (
                  <FieldStatus id={`q${i}-error`} status="error" attached={false}>
                    {errors[i]}
                  </FieldStatus>
                )}
              </fieldset>
            ))}
            <Button type="button" color="primary" className="w-full max-sm:min-h-11 md:w-auto md:self-start" loading={pending} onClick={check}>
              {t.checkAnswers(lesson.questions.length)}
            </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {looked && (
        <div className="flex flex-col gap-3">
          <p role="status" className="flex items-center gap-2 text-sm font-medium">
            <CircleCheck aria-hidden className="size-4.5 shrink-0" />
            {preview}
          </p>
          {next && (
            <Link href={`${courseBase}/${enrollmentId}?lesson=${next.id}`} className="btn btn-primary w-full md:w-auto md:self-start">
              {t.nextLesson}
            </Link>
          )}
        </div>
      )}

      {lesson.state === "done" && (
        <div className="flex flex-col gap-3">
          {doneOn && (
            <p className="flex items-center gap-2 text-sm font-medium text-success">
              <CircleCheck aria-hidden className="size-4.5 shrink-0" />
              {t.lessonDoneOn(doneOn)}
            </p>
          )}
          {next?.open && (
            <Link href={`${courseBase}/${enrollmentId}?lesson=${next.id}`} className="btn btn-primary btn-lg w-full md:w-auto md:self-start md:px-8">
              {t.nextLesson}
            </Link>
          )}
          {lesson.kind === "video" && (
            <a href={fileUrl} download className="link link-hover inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-primary">
              <Download aria-hidden className="size-4" />
              {t.downloadVideo}
            </a>
          )}
        </div>
      )}
    </>
  );
}
