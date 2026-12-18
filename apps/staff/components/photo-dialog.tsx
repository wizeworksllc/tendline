"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Progress,
} from "@wizeworks/silicaui-react";
import { FileDrop } from "@tendline/ui/file-drop";
import { MoreMenu, type MoreItem } from "@tendline/ui/more-menu";
import { SITE_PHOTO_MAX_BYTES, type ApiError, type PhotoOwner } from "@tendline/contracts";
import { useWords } from "./lang";
import { PersonAvatar } from "./person-avatar";

const ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";

interface Whose {
  owner: PhotoOwner;
  /** The staff member's, client's or facility's ID; "me" for the reader's own. */
  id: string;
  name: string;
  photoId: string | null;
}

/**
 * PLAT-12: add, replace or remove one photo. The file goes up with real
 * progress and can be cancelled (components.md: FileUpload); the API checks
 * the file and who may change the photo, and says why when it refuses.
 */
export function PhotoDialog({ whose, open, onOpenChange }: { whose: Whose; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { lang, t } = useWords();
  const w = t.shared.photo;
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const file = files[0] ?? null;
  const address = `/photo-upload/${whose.owner}/${encodeURIComponent(whose.id)}`;

  function changeOpen(next: boolean) {
    if (!next) {
      xhr.current?.abort();
      setFiles([]);
      setProgress(null);
      setError(null);
    }
    onOpenChange(next);
  }

  const refusal = (text: string) => {
    try {
      return (JSON.parse(text) as ApiError).error.message;
    } catch {
      return w.notFinished;
    }
  };

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError(w.chooseFile);
    const form = new FormData();
    form.set("file", file);
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("PUT", address);
    req.upload.onprogress = (p) => p.lengthComputable && setProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => {
      xhr.current = null;
      if (req.status === 200) {
        router.refresh();
        changeOpen(false);
        return;
      }
      setProgress(null);
      setError(refusal(req.responseText));
    };
    req.onerror = () => {
      xhr.current = null;
      setProgress(null);
      setError(w.checkConnection);
    };
    req.onabort = () => {
      xhr.current = null;
      setProgress(null);
    };
    setError(null);
    setProgress(0);
    req.send(form);
  }

  async function remove() {
    setRemoving(true);
    setError(null);
    const res = await fetch(address, { method: "DELETE" }).catch(() => null);
    setRemoving(false);
    if (!res) return setError(w.checkConnection);
    if (!res.ok) return setError(refusal(await res.text()));
    router.refresh();
    changeOpen(false);
  }

  const uploading = progress !== null;
  const note = whose.owner === "clients" ? w.clientText : whose.owner === "facilities" ? null : w.staffText;
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.title(whose.name)}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{[w.text, note].filter(Boolean).join(" ")}</DialogDescription>
        <form onSubmit={send} className="mt-2 flex flex-col gap-4">
          {whose.photoId && !uploading && <PersonAvatar name={whose.name} photoId={whose.photoId} size="xl" />}
          {uploading ? (
            <Progress color="primary" value={progress} showValue label={w.uploading(file?.name ?? "")} />
          ) : (
            <FileDrop
              lang={lang}
              accept={ACCEPT}
              multiple={false}
              maxSize={SITE_PHOTO_MAX_BYTES}
              value={files}
              onFilesChange={(next) => {
                const last = next.at(-1);
                setFiles(last ? [last] : []);
                setError(null);
              }}
              title={w.drop}
              hint={w.limits}
            />
          )}
          {error && (
            <Alert role="alert" color="error" variant="soft">
              {error}
            </Alert>
          )}
          <DialogFooter className="flex-wrap">
            {whose.photoId && !uploading && (
              <Button type="button" loading={removing} onClick={remove} className="sm:me-auto">
                {w.remove}
              </Button>
            )}
            {uploading ? (
              <Button type="button" variant="ghost" color="neutral" onClick={() => xhr.current?.abort()}>
                {w.cancelUpload}
              </Button>
            ) : (
              <DialogClose>
                <Button type="button" variant="ghost" color="neutral">{t.common.cancel}</Button>
              </DialogClose>
            )}
            <Button type="submit" color="primary" loading={uploading} disabled={!file || removing}>{w.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * PLAT-12: the photo item in a record header's More menu, with the dialog it
 * opens. Other items of the same menu come in `items`, so the header keeps one More.
 */
export function PhotoMenu({ whose, items = [] }: { whose: Whose; items?: MoreItem[] }) {
  const { t } = useWords();
  const [open, setOpen] = useState(false);
  return (
    <>
      <MoreMenu label={t.common.more} items={[{ label: whose.photoId ? t.shared.photo.change : t.shared.photo.add, onSelect: () => setOpen(true) }, ...items]} />
      <PhotoDialog whose={whose} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** PLAT-12: one button that opens the photo dialog, where a page has room for it (the reader's own profile). */
export function PhotoButton({ whose }: { whose: Whose }) {
  const { t } = useWords();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" className="max-sm:min-h-11" onClick={() => setOpen(true)}>{whose.photoId ? t.shared.photo.change : t.shared.photo.add}</Button>
      <PhotoDialog whose={whose} open={open} onOpenChange={setOpen} />
    </>
  );
}
