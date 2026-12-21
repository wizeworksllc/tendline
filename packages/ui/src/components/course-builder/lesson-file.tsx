"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Button, Card, CardBody, Checkbox, Heading, Progress } from "@wizeworks/silicaui-react";
import { CAPTION_LANGUAGES, COURSE_ACCEPT, COURSE_LIMITS as L, type CaptionLanguage, type CourseFileInfo, type EditorLesson, type Localized } from "@tendline/contracts";
import { courseBuilderWords, type Lang } from "@tendline/i18n";
import { AlertTriangle, Check, CircleAlert, CircleCheck, ExternalLink, FileType, Video } from "../../icons";
import { FileDrop } from "../file-drop/file-drop";
import { keptUntil, megabytes, runTime } from "./lines";
import { sendFile } from "./send-file";
import { dropUpload, minutesLeft, percentOf, startOver, startUpload, stopUpload, useUploads, type Upload, type UploadFor } from "./upload-manager";

interface FileProps {
  /** The course the lesson is in: the toast names it. */
  course: { id: string; title: Localized };
  lesson: EditorLesson;
  lang: Lang;
  /** "/training/<course>/draft": where files go and come from. */
  draftBase: string;
  /** Loads the lesson again after a file changed. */
  refresh: () => void;
}

/** One of the three things that happen to a video. */
function Step({ n, state, title, text }: { n: number; state: "done" | "now" | "later"; title: string; text: string }) {
  const mark = state === "done" ? "bg-success/15 text-success" : state === "now" ? "bg-primary text-primary-content" : "bg-base-200 text-base-content";
  return (
    <li className="flex items-start gap-3 border-t border-base-300 py-3 first:border-t-0" aria-current={state === "now" ? "step" : undefined}>
      <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${mark}`}>
        {state === "done" ? <Check className="size-4" /> : n}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-secondary">{text}</span>
      </span>
    </li>
  );
}

/** `stoppedAt`: the upload stopped at this percent and waits for the video again. */
function Steps({ now, upload, lang, stoppedAt }: { now: 1 | 2; upload: Upload | undefined; lang: Lang; stoppedAt?: number }) {
  const s = courseBuilderWords(lang).file.steps;
  const left = upload ? minutesLeft(upload) : null;
  const first = now === 2 ? s.done : stoppedAt !== undefined ? s.stopped(stoppedAt) : left === null ? s.working : left === 0 ? s.soon : s.left(left);
  return (
    <ol className="flex flex-col">
      <Step n={1} state={now === 1 ? "now" : "done"} title={s.upload} text={first} />
      <Step n={2} state={now === 2 ? "now" : "later"} title={s.ready} text={s.readyText} />
      <Step n={3} state="later" title={s.watch} text={s.watchText} />
    </ol>
  );
}

/** A video on its way from this tab. */
function Uploading({ upload, lang }: { upload: Upload; lang: Lang }) {
  const t = courseBuilderWords(lang).file;
  const percent = percentOf(upload);
  return (
    <Card className="bg-base-200">
      <CardBody className="gap-3 p-4">
      <div className="flex items-center gap-3">
        <Video aria-hidden className="size-6 shrink-0 text-primary" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{t.yours}</span>
          <span className="text-sm text-secondary tabular-nums">{t.sent(megabytes(upload.sent, lang), megabytes(upload.total, lang))}</span>
        </span>
        <span aria-hidden className="text-lg font-semibold tabular-nums">{percent}%</span>
      </div>
      <Progress color="primary" size="sm" value={percent} aria-label={t.yours} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="min-w-0 flex-1 basis-48 text-sm text-secondary" aria-live="polite">{upload.slow ? t.slow : t.keepOpen}</span>
        <Button type="button" size="sm" className="max-sm:min-h-11" onClick={() => stopUpload(upload.lessonId)}>
          {t.cancelUpload}
        </Button>
      </div>
      </CardBody>
    </Card>
  );
}

const aboutOf = ({ course, lesson }: Pick<FileProps, "course" | "lesson">): UploadFor => ({ courseId: course.id, lessonId: lesson.id, course: course.title, lesson: lesson.title });

/** The consent box: a video can't be chosen before it is ticked. */
function Consent({ lang, checked, onChange }: { lang: Lang; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <Checkbox color="primary" checked={checked} onChange={(e) => onChange(e.target.checked)}>
      {courseBuilderWords(lang).file.consent}
    </Checkbox>
  );
}

/**
 * Choosing a video: the consent box first, then the file. `goOn`: the upload that stopped, to go on
 * with; that video was ticked for already, so the box is not asked again (a different one is, in GoOn).
 */
function ChooseVideo({ course, lesson, lang, draftBase, goOn = null }: Omit<FileProps, "refresh"> & { goOn?: string | null }) {
  const t = courseBuilderWords(lang).file;
  const [ticked, setTicked] = useState(false);
  const consent = ticked || !!goOn;
  return (
    <div className="flex flex-col gap-3">
      {!goOn && <Consent lang={lang} checked={ticked} onChange={setTicked} />}
      <FileDrop
        lang={lang}
        accept={COURSE_ACCEPT.video}
        multiple={false}
        maxSize={L.videoBytes}
        disabled={!consent}
        value={[]}
        onFilesChange={(files) => {
          const file = files[0];
          if (file) void startUpload(draftBase, aboutOf({ course, lesson }), file, goOn);
        }}
        title={goOn ? t.chooseSame : t.chooseVideo}
        hint={consent ? t.videoText : t.consentFirst}
      />
    </div>
  );
}

function Problem({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <Alert color="error" variant="soft" role="alert">
      <CircleAlert aria-hidden />
      <AlertContent>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-2">
          {text}
          {action}
        </AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** LMS-06: an upload that stopped: what arrived, until when it is kept, and the same video again (OTrnUpResume). */
function GoOn({ file, upload, lang, back, ...props }: Omit<FileProps, "refresh"> & { file: CourseFileInfo; upload: Upload | undefined; back: ReactNode }) {
  const t = courseBuilderWords(lang).file;
  const [consent, setConsent] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Alert color="warning" variant="soft">
        <AlertTriangle aria-hidden />
        <AlertContent className="min-w-0 flex-1">
          <AlertTitle>{t.stoppedTitle(file.percent)}</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <span className="tabular-nums">{t.arrived(megabytes((file.bytes * file.percent) / 100, lang), megabytes(file.bytes, lang))}</span>
            <Progress color="warning" size="sm" value={file.percent} aria-label={t.stoppedTitle(file.percent)} />
            {file.keepUntil && <span>{t.stoppedText(keptUntil(file.keepUntil, lang))}</span>}
            {back}
          </AlertDescription>
        </AlertContent>
      </Alert>
      {upload?.problem === "not_same" && (
        <Problem
          title={t.notSameTitle}
          text={t.notSameText}
          action={
            <>
              <Consent lang={lang} checked={consent} onChange={setConsent} />
              <Button type="button" size="sm" className="max-sm:min-h-11" disabled={!consent} onClick={() => startOver(props.lesson.id)}>
                {t.startOver}
              </Button>
            </>
          }
        />
      )}
      <ChooseVideo {...props} lang={lang} goOn={file.id} />
      <p className="text-sm text-secondary">{t.otherVideo}</p>
    </div>
  );
}

/** LMS-06: a lesson's video: choose it, watch it arrive and be made ready, then play it (OTrnUpload, OTrnVideo). */
export function VideoCard({ course, lesson, lang, draftBase, refresh }: FileProps) {
  const t = courseBuilderWords(lang).file;
  const upload = useUploads().get(lesson.id);
  const [replacing, setReplacing] = useState(false);
  const [dropping, setDropping] = useState(false);
  const file: CourseFileInfo | null = lesson.fileInfo;
  const going = !!upload && !upload.problem;
  // The upload ended, one way or the other: the server says what the lesson has now.
  const was = useRef(going);
  useEffect(() => {
    if (was.current && !going) refresh();
    if (going) setReplacing(false);
    was.current = going;
  }, [going, refresh]);

  const goBack = async () => {
    setDropping(true);
    stopUpload(lesson.id);
    if (file && (await dropUpload(draftBase, file.id))) refresh();
    setDropping(false);
  };
  const back = file?.hasOld ? (
    <Button type="button" size="sm" className="max-sm:min-h-11" loading={dropping} onClick={() => void goBack()}>
      {t.goBack}
    </Button>
  ) : null;
  // The server kept what arrived, and nothing sends it now: it waits for the same video.
  const stopped = file?.state === "uploading" && !going && upload?.problem !== "not_a_video";

  const preparing = file?.state === "waiting" || file?.state === "processing";
  const ready = file?.state === "ready";
  const src = file ? `${draftBase}/files/${file.id}/content` : "";
  return (
    <Card>
      <CardBody className="gap-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Heading level={2} size={5}>{t.video}</Heading>
            <p className="text-sm text-secondary">{ready && !going && file.seconds ? runTime(file.seconds, lang) : t.videoText}</p>
          </div>
          {ready && !going && (
            <Button type="button" size="sm" className="max-sm:min-h-11" aria-expanded={replacing} onClick={() => setReplacing((on) => !on)}>
              {replacing ? t.keepOld : t.replace}
            </Button>
          )}
        </div>
        {going ? (
          <>
            <Uploading upload={upload} lang={lang} />
            <Steps now={1} upload={upload} lang={lang} />
          </>
        ) : preparing ? (
          <Steps now={2} upload={undefined} lang={lang} />
        ) : stopped ? (
          <>
            <GoOn
              file={file}
              upload={upload}
              course={course}
              lesson={lesson}
              lang={lang}
              draftBase={draftBase}
              back={
                <Button type="button" size="sm" className="self-start max-sm:min-h-11" loading={dropping} onClick={() => void goBack()}>
                  {file.hasOld ? t.goBack : t.cancelUpload}
                </Button>
              }
            />
            <Steps now={1} upload={undefined} lang={lang} stoppedAt={file.percent} />
          </>
        ) : (
          <>
            {upload?.problem && <Problem title={t.failedTitle} text={upload.problem === "not_a_video" ? t.error.not_a_video : t.uploadFailed} />}
            {file?.state === "failed" && !upload && <Problem title={t.failedTitle} text={t.error[file.error ?? "broken"]} action={back} />}
            {ready && !replacing && (
              <>
                <video key={file.id} controls playsInline preload="metadata" className="aspect-video w-full rounded-box bg-neutral" aria-label={t.video} src={src}>
                  {CAPTION_LANGUAGES.map((c) => {
                    const id = lesson.captions[c];
                    return id ? <track key={id} kind="captions" src={`${draftBase}/files/${id}/content`} srcLang={c} label={c === "es" ? courseBuilderWords(lang).lesson.spanish : courseBuilderWords(lang).lesson.english} default={c === lang} /> : null;
                  })}
                </video>
                <p className="flex flex-wrap items-center gap-2 text-sm text-secondary">
                  <Badge color="success" variant="soft">
                    <CircleCheck aria-hidden />
                    {t.readyBadge}
                  </Badge>
                  {t.readyText}
                </p>
              </>
            )}
            {(!ready || replacing) && <ChooseVideo course={course} lesson={lesson} lang={lang} draftBase={draftBase} />}
          </>
        )}
      </CardBody>
    </Card>
  );
}

/** One small upload at a time, with its progress and why it was refused. */
function useSmallUpload(lang: Lang, refresh: () => void) {
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const send = async (url: string, file: File) => {
    setError(null);
    setPercent(0);
    const sent = await sendFile(url, file, setPercent);
    setPercent(null);
    if (sent.ok) refresh();
    else setError(sent.refused ?? courseBuilderWords(lang).file.uploadFailed);
    return sent.ok;
  };
  return { percent, error, send };
}

/** LMS-06: a lesson's PDF. */
export function DocumentCard({ lesson, lang, draftBase, refresh }: FileProps) {
  const t = courseBuilderWords(lang).file;
  const up = useSmallUpload(lang, refresh);
  const [replacing, setReplacing] = useState(false);
  const file = lesson.fileInfo;
  return (
    <Card>
      <CardBody className="gap-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Heading level={2} size={5}>{t.pdf}</Heading>
            <p className="text-sm text-secondary">{t.pdfText}</p>
          </div>
          {file && (
            <Button type="button" size="sm" className="max-sm:min-h-11" aria-expanded={replacing} onClick={() => setReplacing((on) => !on)}>
              {replacing ? t.keepOld : t.replace}
            </Button>
          )}
        </div>
        {file && !replacing && (
          <Card>
            <CardBody className="flex-row flex-wrap items-center gap-3 p-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-field bg-primary/10 text-primary">
              <FileType className="size-5" />
            </span>
            <span className="min-w-0 flex-1 text-sm text-secondary">{t.size(megabytes(file.bytes, lang))}</span>
            <a href={`${draftBase}/files/${file.id}/content`} target="_blank" rel="noopener" className="btn btn-sm max-sm:min-h-11">
              <ExternalLink aria-hidden />
              {t.open}
            </a>
            </CardBody>
          </Card>
        )}
        {(!file || replacing) &&
          (up.percent === null ? (
            <FileDrop
              lang={lang}
              accept={COURSE_ACCEPT.document}
              multiple={false}
              maxSize={L.documentBytes}
              value={[]}
              onFilesChange={(files) => {
                const next = files[0];
                if (next) void up.send(`${draftBase}/lessons/${lesson.id}/document`, next).then((ok) => ok && setReplacing(false));
              }}
              title={t.choosePdf}
              hint={t.pdfText}
            />
          ) : (
            <Progress color="primary" value={up.percent} showValue label={t.sending} />
          ))}
        {up.error && (
          <Alert role="alert" color="error" variant="soft">
            {up.error}
          </Alert>
        )}
      </CardBody>
    </Card>
  );
}

function CaptionRow({ lesson, lang, draftBase, refresh, which, last }: FileProps & { which: CaptionLanguage; last: boolean }) {
  const w = courseBuilderWords(lang);
  const t = w.file;
  const up = useSmallUpload(lang, refresh);
  const input = useRef<HTMLInputElement>(null);
  const has = !!lesson.captions[which];
  const name = which === "es" ? w.lesson.spanish : w.lesson.english;
  return (
    <li className={`flex flex-col gap-2 border-t border-base-300 py-3 ${last ? "pb-0" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex min-w-0 flex-1 basis-40 flex-col gap-0.5">
          <span className="font-semibold">{name}</span>
          <span className="text-sm text-secondary">{has ? t.addedText : which === "es" ? t.noneEs : t.noneEn}</span>
        </span>
        <Badge color={has ? "success" : "warning"} variant="soft" className="shrink-0 whitespace-nowrap">
          {has ? <CircleCheck aria-hidden /> : <AlertTriangle aria-hidden />}
          {has ? t.added : t.missing}
        </Badge>
        <input
          ref={input}
          type="file"
          hidden
          accept={COURSE_ACCEPT.captions}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void up.send(`${draftBase}/lessons/${lesson.id}/captions/${which}`, file);
          }}
        />
        <Button type="button" size="sm" className="max-sm:min-h-11" aria-label={`${has ? t.replace : t.addFile}: ${name}`} loading={up.percent !== null} onClick={() => input.current?.click()}>
          {has ? t.replace : t.addFile}
        </Button>
      </div>
      {up.error && (
        <Alert role="alert" color="error" variant="soft">
          {up.error}
        </Alert>
      )}
    </li>
  );
}

/** LMS-06: a video's captions, one file for each language. */
export function CaptionsCard(p: FileProps) {
  const t = courseBuilderWords(p.lang).file;
  return (
    <Card>
      <CardBody className="gap-4 p-4 sm:p-5">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5}>{t.captions}</Heading>
          <p className="text-sm text-secondary">{t.captionsText}</p>
        </div>
        <ul className="flex flex-col">
          {CAPTION_LANGUAGES.map((c, n) => (
            <CaptionRow key={c} {...p} which={c} last={n === CAPTION_LANGUAGES.length - 1} />
          ))}
        </ul>
        <p className="text-sm text-secondary">{t.captionsHint}</p>
      </CardBody>
    </Card>
  );
}
