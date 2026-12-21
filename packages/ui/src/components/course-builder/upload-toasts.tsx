"use client";
// LMS-06 (D-118): on every page of the office app and the console, a toast for each
// video uploading in this tab: how far it is, and "keep this tab open". It stays until
// the video is there (OTrnUpToast). After a sign-in or a reload, a toast for each of the
// person's own uploads that stopped, with Finish upload (OTrnUpStopped). Lesson and
// course names only: no client is ever named in a course (CONTENT-07).
import { useEffect, useRef } from "react";
import { useToast } from "@wizeworks/silicaui-react";
import { COURSE_LIMITS, type StoppedUpload } from "@tendline/contracts";
import { courseBuilderWords, localize, type Lang } from "@tendline/i18n";
import { lessonHref } from "./app";
import { keptUntil, megabytes, nameOf } from "./lines";
import { minutesLeft, onUploadEnd, percentOf, useUploads, type Upload } from "./upload-manager";

/** The button under the words, as in "Tendline was updated". */
const BUTTON_BELOW = "flex-wrap [&>.toast-content]:basis-[calc(100%-2.5rem)] [&>.toast-action]:order-last [&>.toast-action]:ms-0";
const DONE_MS = 8_000;

type Toasts = ReturnType<typeof useToast>;

function Going({ u, lang }: { u: Upload; lang: Lang }) {
  const w = courseBuilderWords(lang);
  const percent = percentOf(u);
  return (
    <span className="flex flex-col gap-2">
      <span>{w.uploadToast.of(nameOf({ title: u.lesson }, lang), localize(u.course, lang))}</span>
      <span className="flex items-center gap-3">
        {/* Silica's progress classes on spans: a toast's words are a <p>, which can't hold the component's <div>. */}
        <span role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={w.uploadToast.title} className="progress progress-primary progress-sm block flex-1">
          <span className="progress-bar block" style={{ width: `${percent}%` }} />
        </span>
        <span className="font-semibold tabular-nums">{percent}%</span>
      </span>
      <span className="tabular-nums">{w.uploadToast.left(w.file.sent(megabytes(u.sent, lang), megabytes(u.total, lang)), minutesLeft(u))}</span>
      <span>{u.slow ? w.file.slow : w.uploadToast.keep}</span>
    </span>
  );
}

/** "Your video stopped at 62%", with Finish upload. */
function addStopped(toast: Toasts, s: Pick<StoppedUpload, "courseId" | "lessonId" | "course" | "lesson" | "percent" | "keepUntil">, lang: Lang, go: (href: string) => void): void {
  const w = courseBuilderWords(lang).uploadToast;
  const id = toast.add({
    type: "warning",
    title: w.stoppedTitle(s.percent),
    description: `${w.of(nameOf({ title: s.lesson }, lang), localize(s.course, lang))}. ${w.stoppedText(keptUntil(s.keepUntil, lang))}`,
    timeout: 0,
    data: { className: BUTTON_BELOW },
    actionProps: {
      children: w.finish,
      onClick: () => {
        toast.close(id);
        go(lessonHref(s.courseId, s.lessonId));
      },
    },
  });
}

/**
 * In the office app's and the console's layout, for someone signed in, through a small
 * wrapper that gives the app's router. `stoppedAt`: the app's route for the person's
 * stopped uploads. `path`: the page open now. `go`: opens a page in the app, without a reload.
 */
export function UploadToasts({ lang, stoppedAt, path, go }: { lang: Lang; stoppedAt: string; path: string; go: (href: string) => void }) {
  const toast = useToast();
  const uploads = useUploads();
  // useToast gives a new object on every render: the effects must not run again for it.
  const latest = useRef({ toast, go, path, uploads });
  useEffect(() => {
    latest.current = { toast, go, path, uploads };
  });
  /** Lesson → its toast, and the words it shows now. */
  const shown = useRef(new Map<string, { id: string; said: string }>());

  useEffect(() => {
    const { toast: t, go } = latest.current;
    const w = courseBuilderWords(lang).uploadToast;
    for (const u of uploads.values()) {
      if (u.problem) continue;
      const was = shown.current.get(u.lessonId);
      // The lesson's own page shows the upload already (components.md: never a toast and an alert for one thing).
      if (path === lessonHref(u.courseId, u.lessonId)) {
        if (was) t.close(was.id);
        shown.current.delete(u.lessonId);
        continue;
      }
      const said = `${percentOf(u)}.${minutesLeft(u)}.${u.slow}`;
      if (was?.said === said) continue;
      const look = {
        title: w.title,
        description: <Going u={u} lang={lang} />,
        timeout: 0,
        priority: "low" as const,
        data: { className: BUTTON_BELOW },
        actionProps: { children: w.open, onClick: () => go(lessonHref(u.courseId, u.lessonId)) },
      };
      if (was) t.update(was.id, look);
      shown.current.set(u.lessonId, { id: was?.id ?? t.add(look), said });
    }
  }, [uploads, lang, path]);

  useEffect(
    () =>
      onUploadEnd((u, how) => {
        const { toast: t, go, path: here } = latest.current;
        const was = shown.current.get(u.lessonId);
        shown.current.delete(u.lessonId);
        if (was) t.close(was.id);
        const w = courseBuilderWords(lang).uploadToast;
        if (how === "arrived") t.add({ type: "success", title: w.doneTitle, description: `${nameOf({ title: u.lesson }, lang)}. ${w.doneText}`, timeout: DONE_MS });
        // On the lesson's own page, the lesson says it (components.md: never a toast and an alert for one thing).
        const keepUntil = new Date(Date.now() + COURSE_LIMITS.keepDays * 86_400_000).toISOString();
        if (how === "stopped" && here !== lessonHref(u.courseId, u.lessonId)) addStopped(t, { ...u, percent: percentOf(u), keepUntil }, lang, go);
      }),
    [lang],
  );

  useEffect(() => {
    let gone = false;
    void fetch(stoppedAt, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<StoppedUpload[]>) : []))
      .then((list) => {
        if (gone) return;
        const { toast: t, go, path: here, uploads: now } = latest.current;
        for (const s of list) if (!now.has(s.lessonId) && here !== lessonHref(s.courseId, s.lessonId)) addStopped(t, s, lang, go);
      })
      // slop-ok: no connection is no note; the lesson itself still says the upload stopped.
      .catch(() => null);
    return () => {
      gone = true;
    };
  }, [stoppedAt, lang]);

  return null;
}
