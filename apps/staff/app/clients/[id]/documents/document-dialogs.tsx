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
  FileUpload,
  Label,
  NativeSelect,
  Progress,
  Switch,
} from "@wizeworks/silicaui-react";
import { DOCUMENT_KINDS, DOCUMENT_MAX_BYTES, type ApiError, type ClientDocument, type DocumentKind } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { RemoveButton } from "@/components/remove-button";
import { initialFormState } from "@/lib/form-state";
import { words } from "@/lib/words";
import { archiveDocument, documentImpact, saveDocument, shareDocument } from "../../people-actions";

const KINDS = Object.fromEntries(DOCUMENT_KINDS.map((k) => [k, words.documentKind[k]]));
const ACCEPT = "application/pdf,image/jpeg,image/png,image/heic,.pdf,.jpg,.jpeg,.png,.heic";
const LIMITS = "A PDF or a photo (JPEG, PNG or HEIC), up to 20 MB";

/** "Consent form 2026.pdf" → "Consent form 2026". */
const titleFrom = (fileName: string) => fileName.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").trim().slice(0, 160);

/**
 * CLIENT-07: upload one file to the record. It goes up with real progress and
 * can be cancelled (components.md: FileUpload); the server checks the type again.
 */
export function UploadDialog({ clientId }: { clientId: string }) {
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
    if (!file) return setError("Choose a file to upload");
    if (!title.trim()) return setError("Give the document a name");
    const form = new FormData();
    form.set("file", file);
    form.set("title", title.trim());
    form.set("kind", kind);
    if (share) form.set("familyCanSee", "1");
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("POST", `/clients/${encodeURIComponent(clientId)}/documents/upload`);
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
        setError("The upload did not finish. Try again.");
      }
    };
    req.onerror = () => {
      xhr.current = null;
      setProgress(null);
      setError("The upload did not finish. Check the connection and try again.");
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
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger>
        <Button>Upload document</Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload a document</DialogTitle>
        </DialogHeader>
        <DialogDescription>Staff on this agency can open it. The family sees it only when you share it.</DialogDescription>
        <form onSubmit={send} className="mt-2 flex flex-col gap-4">
          {uploading ? (
            <Progress color="primary" value={progress} showValue label={`Uploading ${file?.name ?? ""}`} />
          ) : (
            <FileUpload
              accept={ACCEPT}
              multiple={false}
              maxSize={DOCUMENT_MAX_BYTES}
              value={files}
              onFilesChange={pick}
              title="Drop a file here, or click to choose one"
              hint={LIMITS}
            />
          )}
          <Field>
            <FieldLabel required>Name</FieldLabel>
            <FieldControl name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required disabled={uploading} autoComplete="off" />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="document-kind">Kind</Label>
            <NativeSelect id="document-kind" value={kind} onChange={(e) => setKind(e.target.value as DocumentKind)} disabled={uploading}>
              {Object.entries(KINDS).map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </NativeSelect>
          </div>
          <Checkbox checked={share} onChange={(e) => setShare(e.target.checked)} disabled={uploading} color="primary">
            Share with the family now
          </Checkbox>
          {error && (
            <Alert role="alert" color="error" variant="soft">
              {error}
            </Alert>
          )}
          <DialogFooter>
            {uploading ? (
              <Button type="button" variant="ghost" color="neutral" onClick={() => xhr.current?.abort()}>
                Cancel upload
              </Button>
            ) : (
              <DialogClose>
                <Button type="button" variant="ghost" color="neutral">Cancel</Button>
              </DialogClose>
            )}
            <Button type="submit" loading={uploading} disabled={!file}>Upload</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Rename a document or change its kind. */
export function EditDocumentDialog({ clientId, document: d }: { clientId: string; document: ClientDocument }) {
  return (
    <FormDialog
      trigger={<Button size="sm" variant="ghost">Edit</Button>}
      title={`Edit ${d.title}`}
      description="The file stays as it was uploaded. To replace it, upload the new one and remove this one."
      action={saveDocument.bind(null, clientId, d.id)}
      submitLabel="Save document"
    >
      {(v) => (
        <>
          <TextField label="Name" name="title" defaultValue={v?.title ?? d.title} maxLength={160} required />
          <ChoiceField label="Kind" name="kind" options={KINDS} defaultValue={v?.kind ?? d.kind} />
        </>
      )}
    </FormDialog>
  );
}

/** Whether the family sees the document in their portal. Saves as soon as it changes. */
export function ShareSwitch({ clientId, document: d }: { clientId: string; document: ClientDocument }) {
  const [state, action, pending] = useActionState(shareDocument.bind(null, clientId, d.id), initialFormState);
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
          aria-label={`Family can see ${d.title}`}
          checked={checked}
          disabled={pending}
          onCheckedChange={(next) => {
            setChecked(next);
            value.current!.value = String(next);
            form.current!.requestSubmit();
          }}
        />
        <span aria-hidden className={checked ? undefined : "text-secondary"}>{checked ? "Shared" : "Staff only"}</span>
      </label>
      {state.error && <span role="alert" className="text-sm text-error">{state.error}</span>}
    </form>
  );
}

export function RemoveDocumentButton({ clientId, document: d }: { clientId: string; document: ClientDocument }) {
  return (
    <RemoveButton
      label="Remove"
      title={`Remove ${d.title} from the record?`}
      confirmLabel="Remove document"
      pendingLabel="Removing…"
      cancelLabel="Keep document"
      impact={() => documentImpact(d.id)}
      remove={() => archiveDocument(clientId, d.id)}
    />
  );
}
