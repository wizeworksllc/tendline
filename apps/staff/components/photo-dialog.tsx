"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, FieldLabel, NativeSelect, Progress } from "@wizeworks/silicaui-react";
import { DateField } from "@tendline/ui/date-field";
import { FileDrop } from "@tendline/ui/file-drop";
import { MoreMenu, type MoreItem } from "@tendline/ui/more-menu";
import { PHOTO_CONSENT_FROM, SITE_PHOTO_MAX_BYTES, type ApiError, type PhotoConsent, type PhotoOwner } from "@tendline/contracts";
import { staffFormat } from "@tendline/i18n";
import { useWords } from "./lang";
import { PersonAvatar } from "./person-avatar";

const ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";

interface Whose {
  owner: PhotoOwner;
  /** The staff member's, client's or facility's ID; "me" for the reader's own. */
  id: string;
  name: string;
  photoId: string | null;
  /** D-131: a client's consent on file for the photo shown. */
  consent?: PhotoConsent | null;
}

/**
 * PLAT-12: add, replace or remove one photo. The file goes up with real
 * progress and can be cancelled (components.md: FileUpload); the API checks
 * the file and who may change the photo, and says why when it refuses.
 * D-131: a client's photo asks first who agreed to it and the day.
 */
export function PhotoDialog({ whose, open, onOpenChange }: { whose: Whose; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { lang, t } = useWords();
  const w = t.shared.photo;
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [on, setOn] = useState("");
  const fromId = useId();
  const onId = useId();
  const client = whose.owner === "clients";
  const xhr = useRef<XMLHttpRequest | null>(null);
  const file = files[0] ?? null;
  const address = `/photo-upload/${whose.owner}/${encodeURIComponent(whose.id)}`;

  function changeOpen(next: boolean) {
    if (!next) {
      xhr.current?.abort();
      setFiles([]);
      setProgress(null);
      setError(null);
      setFrom("");
      setOn("");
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
    if (client && (!from || !on)) return setError(w.consentNeeded);
    const form = new FormData();
    if (client) {
      form.set("consentFrom", from);
      form.set("consentOn", on);
    }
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
    <Dialog open={open} disablePointerDismissal onOpenChange={changeOpen}>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.title(whose.name)}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{[w.text, note].filter(Boolean).join(" ")}</DialogDescription>
        <form onSubmit={send} className="mt-2 flex flex-col gap-4">
          {whose.photoId && !uploading && (
            <div className="flex items-center gap-3">
              <PersonAvatar name={whose.name} photoId={whose.photoId} size="xl" label={false} />
              {whose.consent && <p className="text-sm text-secondary">{w.consentOnFile(w.consentFroms[whose.consent.from], staffFormat(lang).dateShort(whose.consent.on))}</p>}
            </div>
          )}
          {client && !uploading && (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 font-semibold">{w.consent}</legend>
              <p className="text-sm text-secondary">{w.consentText}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor={fromId} required>{w.consentFrom}</FieldLabel>
                  <NativeSelect id={fromId} value={from} required onChange={(e) => setFrom(e.target.value)}>
                    <option value="">{w.chooseWho}</option>
                    {PHOTO_CONSENT_FROM.map((k) => (
                      <option key={k} value={k}>{w.consentFroms[k]}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel id={onId} required>{w.consentOn}</FieldLabel>
                  <DateField mode="type" lang={lang} name="consentOn" value={on} onValueChange={setOn} required labelledBy={onId} />
                </Field>
              </div>
            </fieldset>
          )}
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
            <PageNote role="alert" color="error">
              {error}
            </PageNote>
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
