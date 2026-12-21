"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Fieldset, FieldsetLegend, Progress } from "@wizeworks/silicaui-react";
import { DOCUMENT_MAX_BYTES, GUARDIAN_ROLES, LIVING_SITUATIONS, REFERRAL_RISKS, type ApiError, type ReferralDetail } from "@tendline/contracts";
import { FileDrop } from "@tendline/ui/file-drop";
import { CheckboxesField, ChoiceField, DateTextField, FormDialog, TextAreaField, TextField, picked } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { refused, type FormState } from "@/lib/form-state";
import { postForm } from "@/lib/post-form";
import { saveDetails, saveUci } from "./actions";
import { filesPath, pick } from "./referrals";

type Sent = Partial<Record<string, string>> | null;
export interface CenterOption {
  id: string;
  name: string;
}

/** REF-02: behaviors, home, school and family, all optional. The Add referral form and Edit both ask for them. */
export function MoreDetailFields({ v }: { v: Sent }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  return (
    <>
      <TextAreaField label={w.behaviors} name="behaviors" defaultValue={v?.behaviors} maxLength={2000} rows={3} hint={w.behaviorsHint} />
      <CheckboxesField legend={w.last90} name="risks" options={pick(REFERRAL_RISKS, terms.referralRisk)} checked={picked(v?.risks)} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label={w.diagnosis} name="diagnosis" defaultValue={v?.diagnosis} maxLength={300} />
        <TextField label={w.schoolOrProgram} name="school" defaultValue={v?.school} maxLength={200} />
        <ChoiceField label={w.livesWhere} name="living" options={{ "": k.notGiven, ...pick(LIVING_SITUATIONS, terms.livingSituation) }} defaultValue={v?.living ?? ""} />
        <TextField label={k.city} name="city" defaultValue={v?.city} maxLength={80} />
        <ChoiceField label={w.languageHome} name="language" options={terms.language} defaultValue={v?.language ?? "en"} />
      </div>
      <CheckboxesField legend={w.interpreter} name="interpreter" options={{ yes: w.needsInterpreter }} checked={picked(v?.interpreter)} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextField label={w.guardian} name="guardianName" defaultValue={v?.guardianName} maxLength={120} />
        <ChoiceField label={w.guardianRole} name="guardianRole" options={{ "": k.notGiven, ...pick(GUARDIAN_ROLES, terms.guardianRole) }} defaultValue={v?.guardianRole ?? ""} />
        <TextField label={w.guardianPhone} name="guardianPhone" type="tel" defaultValue={v?.guardianPhone} maxLength={40} />
      </div>
    </>
  );
}

/** A coordinator the agency has no phone or email for yet. */
export function CoordinatorFields({ v }: { v: Sent }) {
  const w = useWords().t.clients.referrals;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <TextField label={w.coordinatorName} name="coordinatorName" defaultValue={v?.coordinatorName} required maxLength={120} />
      <TextField label={w.coordinatorPhone} name="coordinatorPhone" type="tel" defaultValue={v?.coordinatorPhone} maxLength={40} />
      <TextField label={w.coordinatorEmail} name="coordinatorEmail" type="email" defaultValue={v?.coordinatorEmail} maxLength={200} />
    </div>
  );
}

/** What the form shows for a referral on file. */
const given = (r: ReferralDetail): Record<string, string> => ({
  firstName: r.firstName,
  lastName: r.lastName,
  dob: r.dob,
  uci: r.uci ?? "",
  service: r.service,
  regionalCenterId: r.regionalCenter.id,
  coordinatorName: r.coordinator.name,
  coordinatorPhone: r.coordinator.phone ?? "",
  coordinatorEmail: r.coordinator.email ?? "",
  behaviors: r.behaviors ?? "",
  risks: r.risks.join("\n"),
  diagnosis: r.diagnosis ?? "",
  school: r.school ?? "",
  living: r.living ?? "",
  city: r.city ?? "",
  language: r.language,
  interpreter: r.interpreter ? "yes" : "",
  guardianName: r.guardianName ?? "",
  guardianRole: r.guardianRole ?? "",
  guardianPhone: r.guardianPhone ?? "",
});

/** D-117: fix what came in wrong, while the referral is open. */
export function EditDetailsDialog({ referral: r, centers }: { referral: ReferralDetail; centers: CenterOption[] }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={t.common.editNamed(w.details)}>{t.common.edit}</Button>}
      title={w.edit.title}
      description={w.edit.text}
      action={saveDetails.bind(null, r.id)}
      submitLabel={w.edit.submit}
      size="lg"
    >
      {(sent) => {
        const v: Sent = sent ?? given(r);
        return (
          <>
            <Fieldset className="flex flex-col gap-4">
              <FieldsetLegend className="float-left">{w.edit.person}</FieldsetLegend>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField label={k.firstName} name="firstName" defaultValue={v.firstName} required maxLength={80} />
                <TextField label={k.lastName} name="lastName" defaultValue={v.lastName} required maxLength={80} />
                <DateTextField mode="type" label={k.dob} name="dob" defaultValue={v.dob} required />
                <TextField label={w.uciOptional} name="uci" defaultValue={v.uci} mono maxLength={7} inputMode="numeric" hint={w.uciHint} />
                <ChoiceField label={k.service} name="service" options={terms.serviceLong} defaultValue={v.service ?? r.service} />
              </div>
            </Fieldset>
            <Fieldset className="flex flex-col gap-4 border-t border-base-200 pt-4">
              <FieldsetLegend className="float-left">{w.coordinator}</FieldsetLegend>
              <ChoiceField label={k.regionalCenter} name="regionalCenterId" options={Object.fromEntries(centers.map((c) => [c.id, c.name]))} defaultValue={v.regionalCenterId ?? r.regionalCenter.id} />
              <CoordinatorFields v={v} />
            </Fieldset>
            <Fieldset className="flex flex-col gap-4 border-t border-base-200 pt-4">
              <FieldsetLegend className="float-left">{w.edit.home}</FieldsetLegend>
              <MoreDetailFields v={v} />
            </Fieldset>
          </>
        );
      }}
    </FormDialog>
  );
}

/** BILL-02 (D-117): the invoice needs the UCI, and many referrals come without one. */
export function AddUciDialog({ id, name }: { id: string; name: string }) {
  const { t } = useWords();
  const w = t.clients.referrals;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.check.addUci}</Button>}
      title={w.check.addUci}
      description={name}
      action={saveUci.bind(null, id)}
      submitLabel={w.edit.uciSubmit}
      size="sm"
    >
      {(v) => <TextField label={t.clients.field.uci} name="uci" defaultValue={v?.uci} mono maxLength={7} inputMode="numeric" hint={w.uciHint} required />}
    </FormDialog>
  );
}

const ACCEPT = "application/pdf,image/jpeg,image/png,image/heic,.pdf,.jpg,.jpeg,.png,.heic";

/** D-117: a file that came after the referral, such as the IPP. It goes up with real progress. */
export function AddFileDialog({ id }: { id: string }) {
  const { lang, t } = useWords();
  const w = t.clients.referrals;
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [open, setOpen] = useState(false);

  async function send(prev: FormState, form: FormData): Promise<FormState> {
    if (!file) return refused(prev, form, w.chooseFile);
    const body = new FormData();
    body.set("file", file);
    setProgress(0);
    const res = await postForm<ApiError | null>(filesPath(id), body, setProgress);
    setProgress(null);
    if (res?.status !== 200) return refused(prev, form, res?.body?.error.message ?? w.notAdded);
    router.refresh();
    return { ...prev, error: null, saved: prev.saved + 1 };
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setFile(null);
      }}
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.addFile}</Button>}
      title={w.addFile}
      description={w.addFileText}
      action={send}
      submitLabel={w.addFile}
    >
      {() =>
        progress === null ? (
          <FileDrop lang={lang} accept={ACCEPT} multiple={false} maxSize={DOCUMENT_MAX_BYTES} value={file ? [file] : []} onFilesChange={(next) => setFile(next.at(-1) ?? null)} title={w.dropFile} hint={w.fileLimits} />
        ) : (
          <Progress color="primary" value={progress} showValue label={w.uploading(file?.name ?? "")} />
        )
      }
    </FormDialog>
  );
}
