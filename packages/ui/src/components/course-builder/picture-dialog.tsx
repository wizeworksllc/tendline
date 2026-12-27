"use client";

import { PageNote } from "../page-note/page-note";
import { useRef, useState } from "react";
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, FieldControl, FieldDescription, FieldLabel, Progress } from "@wizeworks/silicaui-react";
import { CONTENT_LIMITS, CONTENT_MEDIA_LIMITS, COURSE_ACCEPT, type CaptionLanguage, type ContentMedia } from "@tendline/contracts";
import { courseBuilderWords, type Lang } from "@tendline/i18n";
import { FileDrop } from "../file-drop/file-drop";
import { sendFile } from "./send-file";

/** LMS-05: upload a picture for a written page, with what it shows, which is required. */
export function PictureDialog({
  lang,
  writing,
  open,
  onOpenChange,
  uploadTo,
  onAdded,
}: {
  lang: Lang;
  /** The language the description is in. */
  writing: CaptionLanguage;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  uploadTo: string;
  onAdded: (media: ContentMedia, words: string) => void;
}) {
  const w = courseBuilderWords(lang);
  const t = w.file;
  const [files, setFiles] = useState<File[]>([]);
  const [words, setWords] = useState("");
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);

  function changeOpen(next: boolean) {
    if (!next) {
      stop.current?.abort();
      stop.current = null;
      setFiles([]);
      setWords("");
      setPercent(null);
      setError(null);
    }
    onOpenChange(next);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    // The dialog sits inside the lesson's page, whose own form must not hear this.
    e.stopPropagation();
    const file = files[0];
    if (!file) return setError(t.needPicture);
    if (!words.trim()) return setError(w.lesson.needAlt);
    setError(null);
    setPercent(0);
    const mine = new AbortController();
    stop.current = mine;
    const sent = await sendFile<ContentMedia>(uploadTo, file, setPercent, mine.signal);
    if (mine.signal.aborted) return;
    if (sent.ok) {
      onAdded(sent.body, words.trim());
      changeOpen(false);
      return;
    }
    setPercent(null);
    setError(sent.refused ?? t.uploadFailed);
  }

  const sending = percent !== null;
  return (
    <Dialog open={open} disablePointerDismissal onOpenChange={changeOpen}>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.addPicture}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{w.lesson.consentWords}</DialogDescription>
        <form onSubmit={(e) => void send(e)} className="mt-4 flex flex-col gap-4">
          {sending ? (
            <Progress color="primary" value={percent} showValue label={t.sending} />
          ) : (
            <FileDrop
              lang={lang}
              accept={COURSE_ACCEPT.image}
              multiple={false}
              maxSize={CONTENT_MEDIA_LIMITS.imageBytes}
              value={files}
              onFilesChange={(next) => {
                setFiles(next.slice(-1));
                setError(null);
              }}
              title={t.choosePicture}
              hint={t.picture}
            />
          )}
          <Field>
            <FieldLabel>{w.lesson.pictureShows}</FieldLabel>
            <FieldControl lang={writing} value={words} onChange={(e) => setWords(e.target.value)} maxLength={CONTENT_LIMITS.alt} disabled={sending} autoComplete="off" />
            <FieldDescription>{w.lesson.pictureHint}</FieldDescription>
          </Field>
          {error && (
            <PageNote role="alert" color="error">
              {error}
            </PageNote>
          )}
          <DialogFooter>
            <DialogClose>
              <Button type="button" variant="ghost" color="neutral">
                {w.cancel}
              </Button>
            </DialogClose>
            <Button type="submit" color="primary" loading={sending}>
              {t.add}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
