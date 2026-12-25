"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldControl,
  FieldLabel,
  Label,
  NativeSelect,
  Progress,
  Switch,
} from "@wizeworks/silicaui-react";
import { FileDrop } from "@tendline/ui/file-drop";
import { DOCUMENT_KINDS, DOCUMENT_MAX_BYTES, type ApiError, type ClientDocument, type DocumentKind } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { RemoveButton } from "@/components/remove-button";
import { initialFormState } from "@/lib/form-state";
import { useWords } from "@/components/lang";
import { archiveDocument, documentImpact, saveDocument, shareDocument } from "../../../people-actions";
import { guardAction } from "@tendline/ui/app-updated";

const kinds = (names: Record<DocumentKind, string>) => Object.fromEntries(DOCUMENT_KINDS.map((k) => [k, names[k]]));
const ACCEPT = "application/pdf,image/jpeg,image/png,image/heic,.pdf,.jpg,.jpeg,.png,.heic";

/** "Consent form 2026.pdf" → "Consent form 2026". */
const titleFrom = (fileName: string) => fileName.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").trim().slice(0, 160);

/**
 * CLIENT-07: upload one file to the record. It goes up with real progress and
 * can be cancelled (components.md: FileUpload); the server checks the type again.
 */
export function UploadDialog({ clientId }: { clientId: string }) {
  const { lang, t, terms } = useWords();
  const w = t.clients.documents;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<DocumentKind>("consent");
  const [share, setShare] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const file = files[0] ?? null;

  function reset() {
    setFiles([]);
    setTitle("");
    setKind("consent");
    setShare(false);
    setProgress(null);
    setError(null);
  }

  function changeOpen(next: boolean) {
    if (!next) {
      xhr.current?.abort();
      reset();
    }
    setOpen(next);
  }

  function pick(next: File[]) {
    // One file at a time: a new pick replaces the last.
    const last = next.at(-1);
    setFiles(last ? [last] : []);
    setError(null);
    if (last && !title) setTitle(titleFrom(last.name));
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError(w.chooseFile);
    if (!title.trim()) return setError(w.giveName);
    const form = new FormData();
    form.set("file", file);
    form.set("title", title.trim());
    form.set("kind", kind);
    if (share) form.set("familyCanSee", "1");
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("POST", `/individuals/${encodeURIComponent(clientId)}/documents/upload`);
    req.upload.onprogress = (p) => p.lengthComputable && setProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => {
      xhr.current = null;
      if (req.status === 201) {
        router.refresh();
        changeOpen(false);
        return;
      }
      setProgress(null);
      try {
        setError((JSON.parse(req.responseText) as ApiError).error.message);
      } catch {
        setError(w.notFinished);
      }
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

  const uploading = progress !== null;
  return (
    <Dialog open={open} disablePointerDismissal onOpenChange={changeOpen}>
      <DialogTrigger>
        <Button>{w.upload}</Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.uploadTitle}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{w.uploadText}</DialogDescription>
        <form onSubmit={send} className="mt-2 flex flex-col gap-4">
          {uploading ? (
            <Progress color="primary" value={progress} showValue label={w.uploading(file?.name ?? "")} />
          ) : (
            <FileDrop lang={lang}
              accept={ACCEPT}
              multiple={false}
              maxSize={DOCUMENT_MAX_BYTES}
              value={files}
              onFilesChange={pick}
              title={w.drop}
              hint={w.limits}
            />
          )}
          <Field>
            <FieldLabel required>{t.clients.field.name}</FieldLabel>
            <FieldControl name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required disabled={uploading} autoComplete="off" />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="document-kind">{w.kind}</Label>
            <NativeSelect id="document-kind" value={kind} onChange={(e) => setKind(e.target.value as DocumentKind)} disabled={uploading}>
              {Object.entries(kinds(terms.documentKind)).map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </NativeSelect>
          </div>
          <Checkbox checked={share} onChange={(e) => setShare(e.target.checked)} disabled={uploading} color="primary">
            {w.shareNow}
          </Checkbox>
          {error && (
            <Alert role="alert" color="error" variant="soft">
              {error}
            </Alert>
          )}
          <DialogFooter>
            {uploading ? (
              <Button type="button" variant="ghost" color="neutral" onClick={() => xhr.current?.abort()}>
                {w.cancelUpload}
              </Button>
            ) : (
              <DialogClose>
                <Button type="button" variant="ghost" color="neutral">{t.common.cancel}</Button>
              </DialogClose>
            )}
            <Button type="submit" color="primary" loading={uploading} disabled={!file}>{w.send}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Rename a document or change its kind. */
export function EditDocumentDialog({ clientId, document: d }: { clientId: string; document: ClientDocument }) {
  const { t, terms } = useWords();
  const w = t.clients.documents;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>}
      title={w.editTitle(d.title)}
      description={w.editText}
      action={saveDocument.bind(null, clientId, d.id)}
      submitLabel={w.save}
    >
      {(v) => (
        <>
          <TextField label={t.clients.field.name} name="title" defaultValue={v?.title ?? d.title} maxLength={160} required />
          <ChoiceField label={w.kind} name="kind" options={kinds(terms.documentKind)} defaultValue={v?.kind ?? d.kind} />
        </>
      )}
    </FormDialog>
  );
}

/** Whether the family sees the document in their portal. Saves as soon as it changes. */
export function ShareSwitch({ clientId, document: d }: { clientId: string; document: ClientDocument }) {
  const { t } = useWords();
  const w = t.clients.documents;
  const [state, action, pending] = useActionState(guardAction(shareDocument.bind(null, clientId, d.id)), initialFormState);
  const form = useRef<HTMLFormElement>(null);
  const value = useRef<HTMLInputElement>(null);
  const [checked, setChecked] = useState(d.familyCanSee);
  useEffect(() => setChecked(d.familyCanSee), [d.familyCanSee, state]);
  return (
    <form ref={form} action={action} className="flex flex-col gap-1">
      <input ref={value} type="hidden" name="on" defaultValue={String(d.familyCanSee)} />
      <label className="inline-flex items-center gap-2">
        <Switch
          color="primary"
          size="sm"
          aria-label={w.familyCanSee(d.title)}
          checked={checked}
          disabled={pending}
          onCheckedChange={(next) => {
            setChecked(next);
            value.current!.value = String(next);
            form.current!.requestSubmit();
          }}
        />
        <span aria-hidden className={checked ? undefined : "text-secondary"}>{checked ? w.shared : w.staffOnly}</span>
      </label>
      {state.error && <span role="alert" className="text-sm text-error">{state.error}</span>}
    </form>
  );
}

export function RemoveDocumentButton({ clientId, document: d }: { clientId: string; document: ClientDocument }) {
  const { t } = useWords();
  const w = t.clients.documents;
  return (
    <RemoveButton
      label={t.common.remove}
      title={w.removeTitle(d.title)}
      confirmLabel={w.removeConfirm}
      pendingLabel={t.clients.field.removing}
      cancelLabel={w.removeKeep}
      impact={() => documentImpact(d.id)}
      remove={() => archiveDocument(clientId, d.id)}
    />
  );
}
