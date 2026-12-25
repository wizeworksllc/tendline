"use client";

// STAFF-05, STAFF-06: the controls on a staff record's Documents and
// onboarding and offboarding panels, and on Settings: Profile.
import { useRef, useState, useTransition } from "react";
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
} from "@wizeworks/silicaui-react";
import { FileDrop } from "@tendline/ui/file-drop";
import { DateField } from "@tendline/ui/date-field";
import { DOCUMENT_MAX_BYTES, STAFF_DOCUMENT_KINDS, type ApiError, type ChecklistKind, type StaffDocument, type StaffDocumentKind } from "@tendline/contracts";
import { ChoiceField, DateTextField, FormDialog, TextField } from "@/components/form-dialog";
import { RemoveButton } from "@/components/remove-button";
import { useWords } from "@/components/lang";
import { archiveStaffDocument, giveList, saveStaffDocument, staffDocumentImpact, tickStep } from "./people-actions";

const kinds = (names: Record<StaffDocumentKind, string>) => Object.fromEntries(STAFF_DOCUMENT_KINDS.map((k) => [k, names[k]]));
const ACCEPT = "application/pdf,image/jpeg,image/png,image/heic,.pdf,.jpg,.jpeg,.png,.heic";
/** "Offer letter_signed.pdf" → "Offer letter signed". */
const titleFrom = (fileName: string) => fileName.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").trim().slice(0, 160);

/** STAFF-05: upload one file to a staff record, with real progress and cancel (components.md: FileUpload). */
export function StaffUploadDialog({ staffId, name }: { staffId: string; name: string }) {
  const { lang, t, terms } = useWords();
  const w = t.people.documents;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<StaffDocumentKind>("offer_letter");
  const [expiresOn, setExpiresOn] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const file = files[0] ?? null;

  function changeOpen(next: boolean) {
    if (!next) {
      xhr.current?.abort();
      setFiles([]);
      setTitle("");
      setKind("offer_letter");
      setExpiresOn(null);
      setProgress(null);
      setError(null);
    }
    setOpen(next);
  }

  function pick(next: File[]) {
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
    if (expiresOn) form.set("expiresOn", expiresOn);
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("POST", `/staff/${encodeURIComponent(staffId)}/documents/upload`);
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
          <DialogTitle>{w.uploadTitle(name)}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{w.uploadText}</DialogDescription>
        <form onSubmit={send} className="mt-2 flex flex-col gap-4">
          {uploading ? (
            <Progress color="primary" value={progress} showValue label={w.uploading(file?.name ?? "")} />
          ) : (
            <FileDrop lang={lang} accept={ACCEPT} multiple={false} maxSize={DOCUMENT_MAX_BYTES} value={files} onFilesChange={pick} title={w.drop} hint={w.limits} />
          )}
          <Field>
            <FieldLabel required>{w.name}</FieldLabel>
            <FieldControl name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required disabled={uploading} autoComplete="off" />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staff-document-kind">{w.kind}</Label>
            <NativeSelect id="staff-document-kind" value={kind} onChange={(e) => setKind(e.target.value as StaffDocumentKind)} disabled={uploading}>
              {Object.entries(kinds(terms.staffDocumentKind)).map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label id="staff-document-expires">{w.expires}</Label>
            <DateField
              mode="pick"
              lang={lang}
              name="expiresOn"
              defaultValue={null}
              placeholder={t.shared.form.pickDate}
              labelledBy="staff-document-expires"
              describedBy="staff-document-expires-hint"
              onValueChange={(v) => setExpiresOn(v || null)}
            />
            <p id="staff-document-expires-hint" className="field-description">{w.expiresHint}</p>
          </div>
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
            <Button type="submit" loading={uploading} disabled={!file}>{w.send}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** STAFF-05: rename a file, change its kind or its expiry. */
export function EditStaffDocumentDialog({ document: d }: { document: StaffDocument }) {
  const { t, terms } = useWords();
  const w = t.people.documents;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>}
      title={w.editTitle(d.title)}
      description={w.editText}
      action={saveStaffDocument.bind(null, d.id)}
      submitLabel={w.save}
    >
      {(v) => (
        <>
          <TextField label={w.name} name="title" defaultValue={v?.title ?? d.title} maxLength={160} required />
          <ChoiceField label={w.kind} name="kind" options={kinds(terms.staffDocumentKind)} defaultValue={v?.kind ?? d.kind} />
          <DateTextField label={w.expires} name="expiresOn" mode="pick" defaultValue={v?.expiresOn ?? d.expiresOn} hint={w.expiresHint} />
        </>
      )}
    </FormDialog>
  );
}

export function RemoveStaffDocumentButton({ document: d }: { document: StaffDocument }) {
  const { t } = useWords();
  const w = t.people.documents;
  return (
    <RemoveButton
      label={t.common.remove}
      title={w.removeTitle(d.title)}
      confirmLabel={w.removeConfirm}
      pendingLabel={w.removing}
      cancelLabel={w.removeKeep}
      impact={() => staffDocumentImpact(d.id)}
      remove={() => archiveStaffDocument(d.id)}
    />
  );
}

/** STAFF-06: one step's box. Saves as soon as it changes; a refusal shows under it. */
export function StepTick({ itemId, title, done, disabled }: { itemId: string; title: string; done: boolean; disabled: boolean }) {
  const { t } = useWords();
  const [checked, setChecked] = useState(done);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-col gap-1">
      <Checkbox
        color="primary"
        aria-label={t.people.checklists.tick(title)}
        checked={checked}
        disabled={disabled || pending}
        onChange={(e) => {
          const next = e.target.checked;
          setChecked(next);
          setError(null);
          start(async () => {
            const refused = await tickStep(itemId, next);
            if (refused) {
              setChecked(!next);
              setError(refused);
            }
          });
        }}
      />
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </span>
  );
}

/** STAFF-06: give someone the agency's steps of one list. */
export function GiveListButton({ staffId, list, label }: { staffId: string; list: ChecklistKind; label: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-col items-end gap-1">
      <Button size="sm" loading={pending} onClick={() => start(async () => setError(await giveList(staffId, list)))}>
        {label}
      </Button>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </span>
  );
}
