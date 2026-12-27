"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useRef, useState } from "react";
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, FieldControl, FieldDescription, FieldLabel, Progress } from "@wizeworks/silicaui-react";
import { FileDrop } from "@tendline/ui/file-drop";
import { CONTENT_LIMITS, CONTENT_MEDIA_LIMITS, type ApiError, type ContentLanguage, type ContentMedia, type ContentMediaKind } from "@tendline/contracts";
import { useWords } from "@/components/lang";

const ACCEPT = { image: "image/jpeg,image/png,image/webp", file: "application/pdf" } as const;

/**
 * CONTENT-05: upload a picture (with its description, which is required) or a
 * PDF (with the words its link shows) for an image or file block. It goes up
 * with real progress and can be cancelled (components.md: FileUpload); the API
 * reads what the file is from its bytes. A new item is saved first, so the
 * upload has an item to belong to.
 */
export function MediaDialog({
  kind,
  lang,
  open,
  onOpenChange,
  itemId,
  onAdded,
}: {
  kind: ContentMediaKind;
  /** The language being written: the description or link words are in it. */
  lang: ContentLanguage;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The item's ID, saving it first when it is new; null when the save was refused (the editor says why). */
  itemId: () => Promise<string | null>;
  onAdded: (media: ContentMedia, words: string) => void;
}) {
  const { lang: reader, t } = useWords();
  const ew = t.office.library.editor;
  const image = kind === "image";
  const [files, setFiles] = useState<File[]>([]);
  const [words, setWords] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const file = files[0] ?? null;

  function changeOpen(next: boolean) {
    if (!next) {
      xhr.current?.abort();
      setFiles([]);
      setWords("");
      setProgress(null);
      setError(null);
    }
    onOpenChange(next);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError(image ? ew.chooseImage : ew.chooseFile);
    if (!words.trim()) return setError(image ? ew.describeIt : ew.nameIt);
    setError(null);
    setProgress(0);
    const id = await itemId();
    if (!id) {
      setProgress(null);
      return changeOpen(false);
    }
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", file);
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("POST", `/library/${id}/media`);
    req.upload.onprogress = (p) => p.lengthComputable && setProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => {
      xhr.current = null;
      if (req.status === 201) {
        onAdded(JSON.parse(req.responseText) as ContentMedia, words.trim());
        changeOpen(false);
        return;
      }
      setProgress(null);
      try {
        setError((JSON.parse(req.responseText) as ApiError).error.message);
      } catch {
        setError(ew.uploadFailed);
      }
    };
    req.onerror = () => {
      xhr.current = null;
      setProgress(null);
      setError(ew.uploadFailed);
    };
    req.onabort = () => {
      xhr.current = null;
      setProgress(null);
    };
    req.send(form);
  }

  const uploading = progress !== null;
  return (
    <Dialog open={open} disablePointerDismissal onOpenChange={changeOpen}>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{image ? ew.addImage : ew.addFile}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{image ? ew.imageAbout : ew.fileAbout}</DialogDescription>
        <form onSubmit={(e) => void send(e)} className="mt-2 flex flex-col gap-4">
          {uploading ? (
            <Progress color="primary" value={progress} showValue label={ew.uploadingName(file?.name ?? "")} />
          ) : (
            <FileDrop lang={reader}
              accept={ACCEPT[kind]}
              multiple={false}
              maxSize={image ? CONTENT_MEDIA_LIMITS.imageBytes : CONTENT_MEDIA_LIMITS.fileBytes}
              value={files}
              onFilesChange={(next) => {
                const last = next.at(-1);
                setFiles(last ? [last] : []);
                setError(null);
              }}
              title={ew.drop}
              hint={image ? ew.pickImage : ew.pickFile}
            />
          )}
          <Field>
            <FieldLabel required>{image ? ew.alt : ew.fileWords}</FieldLabel>
            <FieldControl lang={lang} value={words} onChange={(e) => setWords(e.target.value)} maxLength={image ? CONTENT_LIMITS.alt : 200} required disabled={uploading} autoComplete="off" />
            {image && <FieldDescription>{ew.altHint}</FieldDescription>}
          </Field>
          {error && (
            <PageNote role="alert" color="error">
              {error}
            </PageNote>
          )}
          <DialogFooter>
            {uploading ? (
              <Button type="button" variant="ghost" color="neutral" onClick={() => xhr.current?.abort()}>
                {ew.cancelUpload}
              </Button>
            ) : (
              <DialogClose>
                <Button type="button" variant="ghost" color="neutral">{t.common.cancel}</Button>
              </DialogClose>
            )}
            <Button type="submit" color="primary" loading={uploading} disabled={!file}>
              {image ? ew.addImage : ew.addFile}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
