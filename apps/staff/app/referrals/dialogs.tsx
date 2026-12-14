"use client";

import { useRef, useState } from "react";
import {
  Alert,
  AlertContent,
  AlertTitle,
  Progress,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  FieldControl,
  FieldLabel,
} from "@wizeworks/silicaui-react";
import { FileDrop } from "@tendline/ui/file-drop";
import { Check, ChevronDown, Copy, ExternalLink } from "@tendline/ui/icons";
import {
  DOCUMENT_MAX_BYTES,
  GUARDIAN_ROLES,
  LIVING_SITUATIONS,
  REFERRAL_RISKS,
  STAFF_REFERRAL_SOURCES,
  type LocalTime,
  type ReferralDetail,
  type ReferralDraft,
  type ReferralMove,
  type StaffMember,
} from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, TextAreaField, DateTextField, TextField, picked } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { acceptReferral, addReferral, moveReferral } from "./actions";

export interface CenterOption {
  id: string;
  label: string;
}

const pick = <K extends string>(keys: readonly K[], names: Record<K, string>) => Object.fromEntries(keys.map((k) => [k, names[k]]));

/**
 * WEB-03: the agency's public referral form, to paste into an email to a
 * Service Coordinator. Opening the form needs no account.
 */
export function ReferralFormLinkDialog({ url }: { url: string | null }) {
  const { t } = useWords();
  const w = t.clients.referrals;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <Dialog onOpenChange={() => setCopied(false)}>
      <DialogTrigger>
        <Button>{w.formLink}</Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.formLink}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{w.formText}</DialogDescription>
        {url ? (
          <div className="mt-2 flex flex-col gap-3">
            <Field>
              <FieldLabel>{w.link}</FieldLabel>
              <FieldControl value={url} readOnly onFocus={(e) => e.currentTarget.select()} className="font-mono text-sm" />
            </Field>
            <p aria-live="polite" className="min-h-5 text-sm text-success">
              {copied && w.copiedNote}
            </p>
          </div>
        ) : (
          <Alert color="warning" variant="soft" className="mt-2">
            {w.noWebsite}
          </Alert>
        )}
        <DialogFooter>
          <DialogClose>
            <Button type="button" variant="ghost" color="neutral">{t.common.close}</Button>
          </DialogClose>
          {url && (
            <>
              <Button render={<a href={url} target="_blank" rel="noopener noreferrer" />}>
                <ExternalLink aria-hidden className="size-4" />
                {w.openForm}
              </Button>
              <Button color="primary" onClick={copy}>
                {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
                {copied ? w.copied : w.copy}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * REF-08 (AI pack): the Regional Center's PDF goes up with real progress, the
 * AI reads it, and the fields come back to fill the form. Nothing is saved
 * until staff check the form and add the referral.
 */
function ReadReferralPdf({ onDraft }: { onDraft: (draft: ReferralDraft) => void }) {
  const { lang, t } = useWords();
  const w = t.clients.referrals;
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);

  function read(next: File[]) {
    const pdf = next.at(-1);
    xhr.current?.abort();
    setDone(null);
    setError(null);
    setFile(pdf ?? null);
    if (!pdf) return;
    const form = new FormData();
    form.set("file", pdf);
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("POST", "/referrals/read-pdf");
    req.upload.onprogress = (p) => p.lengthComputable && setProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => {
      xhr.current = null;
      setProgress(null);
      try {
        const body = JSON.parse(req.responseText) as ReferralDraft & { error?: { message: string } };
        if (req.status !== 200) return setError(body.error?.message ?? w.readFailed);
        const filled = Object.values(body).filter((x) => x !== null).length;
        setDone(filled);
        if (filled) onDraft(body);
      } catch {
        setError(w.readFailed);
      }
    };
    req.onerror = () => {
      xhr.current = null;
      setProgress(null);
      setError(w.readFailed);
    };
    setProgress(0);
    req.send(form);
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      {progress !== null ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm">{w.reading(file?.name ?? "")}</p>
          <Progress color="primary" {...(progress < 100 ? { value: progress } : {})} aria-label={w.reading(file?.name ?? "")} />
        </div>
      ) : (
        <FileDrop lang={lang} accept="application/pdf,.pdf" multiple={false} maxSize={DOCUMENT_MAX_BYTES} value={file ? [file] : []} onFilesChange={read} title={w.readPdf} hint={w.readPdfHint} />
      )}
      <div aria-live="polite">
        {done !== null && (
          <Alert color={done ? "success" : "warning"} variant="soft">
            <AlertContent>
              <AlertTitle>{done ? w.readDone(done) : w.readNone}</AlertTitle>
            </AlertContent>
          </Alert>
        )}
        {error && (
          <Alert role="alert" color="error" variant="soft">
            {error}
          </Alert>
        )}
      </div>
    </div>
  );
}

/** REF-03: log a referral that came by email or phone, in under a minute. With the AI pack, the PDF can fill it (REF-08). */
export function AddReferralDialog({ centers, now, ai = false }: { centers: CenterOption[]; now: LocalTime; ai?: boolean }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ReferralDraft | null>(null);
  const [filled, setFilled] = useState(0);
  // What the last try sent wins over the PDF; the PDF wins over the blanks.
  const d = (key: keyof ReferralDraft) => draft?.[key] ?? undefined;
  return (
    <FormDialog
      trigger={<Button color="primary">{w.add}</Button>}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setDraft(null);
      }}
      title={w.addTitle}
      description={w.addText}
      action={addReferral}
      submitLabel={w.add}
      size="lg"
      before={
        ai && open ? (
          <ReadReferralPdf
            onDraft={(next) => {
              setDraft(next);
              setFilled((n) => n + 1);
            }}
          />
        ) : undefined
      }
    >
      {(v) => (
        <div key={filled} className="contents">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ChoiceField label={w.cameBy} name="source" options={pick(STAFF_REFERRAL_SOURCES, terms.referralSource)} defaultValue={v?.source ?? "email"} />
            <DateTextField mode="type" label={w.dateReceived} name="day" defaultValue={v?.day ?? now.day} required />
            <TextField label={w.timeReceived} name="time" type="time" defaultValue={v?.time ?? now.time} hint={w.yourTime} required />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={k.firstName} name="firstName" defaultValue={v?.firstName ?? d("firstName")} required maxLength={80} />
            <TextField label={k.lastName} name="lastName" defaultValue={v?.lastName ?? d("lastName")} required maxLength={80} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <DateTextField mode="type" label={k.dob} name="dob" defaultValue={v?.dob ?? d("dob")} required />
            <TextField label={k.uci} name="uci" defaultValue={v?.uci ?? d("uci")} mono maxLength={7} hint={w.uciHint} />
            <ChoiceField label={w.languageHome} name="language" options={terms.language} defaultValue={v?.language ?? d("language") ?? "en"} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={k.service} name="service" options={terms.serviceLong} defaultValue={v?.service ?? d("service") ?? "crisis"} />
            <ChoiceField
              label={k.regionalCenter}
              name="regionalCenterId"
              options={Object.fromEntries(centers.map((c) => [c.id, c.label]))}
              defaultValue={v?.regionalCenterId ?? centers[0]?.id ?? ""}
            />
          </div>
          <TextAreaField label={w.reasonForReferral} name="reason" defaultValue={v?.reason ?? d("reason")} maxLength={4000} rows={3} required />
          <TextAreaField label={w.behaviorsOfConcern} name="behaviors" defaultValue={v?.behaviors ?? d("behaviors")} maxLength={2000} rows={3} hint={w.behaviorsHint} />
          <CheckboxesField legend={w.risks} name="risks" options={pick(REFERRAL_RISKS, terms.referralRisk)} checked={picked(v?.risks)} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={w.diagnosis} name="diagnosis" defaultValue={v?.diagnosis ?? d("diagnosis")} maxLength={300} />
            <ChoiceField label={w.livesWhere} name="living" options={{ "": k.notGiven, ...pick(LIVING_SITUATIONS, terms.livingSituation) }} defaultValue={v?.living ?? ""} />
            <TextField label={w.schoolOrProgram} name="school" defaultValue={v?.school ?? d("school")} maxLength={200} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={w.guardian} name="guardianName" defaultValue={v?.guardianName ?? d("guardianName")} maxLength={120} />
            <ChoiceField label={w.guardianRole} name="guardianRole" options={{ "": k.notGiven, ...pick(GUARDIAN_ROLES, terms.guardianRole) }} defaultValue={v?.guardianRole ?? ""} />
            <TextField label={w.guardianPhone} name="guardianPhone" type="tel" defaultValue={v?.guardianPhone ?? d("guardianPhone")} maxLength={40} />
          </div>
          <CheckboxesField legend={w.interpreter} name="interpreter" options={{ yes: w.needsInterpreter }} checked={picked(v?.interpreter)} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={w.serviceCoordinator} name="coordinatorName" defaultValue={v?.coordinatorName ?? d("coordinatorName")} required maxLength={120} />
            <TextField label={w.coordinatorPhone} name="coordinatorPhone" type="tel" defaultValue={v?.coordinatorPhone ?? d("coordinatorPhone")} maxLength={40} />
            <TextField label={w.coordinatorEmail} name="coordinatorEmail" type="email" defaultValue={v?.coordinatorEmail ?? d("coordinatorEmail")} maxLength={200} />
          </div>
        </div>
      )}
    </FormDialog>
  );
}

/** REF-06: accept the referral. The client record is made from it, so nothing is typed again. */
export function AcceptDialog({ referral: r, bcbas }: { referral: ReferralDetail; bcbas: StaffMember[] }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  const name = `${r.firstName} ${r.lastName}`;
  const existing = r.existingClient;
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          {/* In the panel's decision row (a container): "Accept" until the row has room for the whole label. */}
          <span className="@lg:hidden">{w.acceptShort}</span>
          <span className="hidden @lg:inline">{existing ? w.acceptAdd : w.acceptNew}</span>
        </Button>
      }
      title={existing ? w.acceptAddTitle : w.acceptNewTitle}
      description={existing ? w.acceptAddText(`${existing.firstName} ${existing.lastName}`) : w.acceptNewText(name)}
      action={acceptReferral.bind(null, r.id, Boolean(existing))}
      submitLabel={w.acceptSubmit}
      size="lg"
    >
      {(v) => (
        <>
          <CheckboxesField legend={k.services} name="services" options={terms.serviceLong} checked={v ? picked(v.services) : [...new Set([...(existing?.services ?? []), r.service])]} />
          <ChoiceField
            label={k.bcba}
            name="bcbaId"
            options={{ "": existing ? w.keepAsIs : k.notAssignedYet, ...Object.fromEntries(bcbas.map((b) => [b.id, b.name])) }}
            defaultValue={v?.bcbaId ?? ""}
          />
          <TextAreaField label={w.note} name="note" defaultValue={v?.note} maxLength={1000} rows={2} hint={w.noteHint} />
        </>
      )}
    </FormDialog>
  );
}

/** A waitlist or a decline says why; a contact may go without a note. */
const NOTE_REQUIRED: Record<ReferralMove, boolean> = { contacted: false, waitlisted: true, declined: true };

/** REF-05: one status change, with its note. Opened by its own button, or from elsewhere with open and onOpenChange. */
export function MoveDialog({ id, status, name, open, onOpenChange }: { id: string; status: ReferralMove; name: string; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const { t } = useWords();
  const m = t.clients.referrals.move[status];
  return (
    <FormDialog
      trigger={open === undefined ? <Button>{m.label}</Button> : undefined}
      open={open}
      onOpenChange={onOpenChange}
      title={m.title}
      description={name}
      action={moveReferral.bind(null, id, status)}
      submitLabel={m.submit}
      submitColor={status === "declined" ? "error" : "primary"}
    >
      {(v) => <TextAreaField label={m.field} name="note" defaultValue={v?.note} maxLength={1000} rows={3} required={NOTE_REQUIRED[status]} hint={m.hint} />}
    </FormDialog>
  );
}

/**
 * REF-05, REF-06: the decision row in the referral panel. It is a container, so it stays one row:
 * Accept and Log contact are always buttons; Waitlist and Decline are buttons only where the row
 * has room for all four, and otherwise sit under More.
 */
export function ReferralDecisions({ referral: r, bcbas }: { referral: ReferralDetail; bcbas: StaffMember[] }) {
  const { t } = useWords();
  const w = t.clients.referrals;
  const name = `${r.firstName} ${r.lastName}`;
  const later: ReferralMove[] = r.status === "waitlisted" ? ["declined"] : ["waitlisted", "declined"];
  const [move, setMove] = useState<ReferralMove | null>(null);
  return (
    <>
      <AcceptDialog referral={r} bcbas={bcbas} />
      <MoveDialog id={r.id} status="contacted" name={name} />
      {later.map((status) => (
        <span key={status} className="hidden @2xl:contents">
          <MoveDialog id={r.id} status={status} name={name} />
        </span>
      ))}
      <span className="contents @2xl:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button>
              {w.more}
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {later.map((status) => (
              <DropdownMenuItem key={status} onClick={() => setMove(status)}>{w.move[status].label}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
      {move && <MoveDialog id={r.id} status={move} name={name} open onOpenChange={(open) => !open && setMove(null)} />}
    </>
  );
}
