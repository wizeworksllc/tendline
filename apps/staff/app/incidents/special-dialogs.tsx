"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useMemo } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { SIR_AGENCIES, SIR_HOW, SIR_MAX, type LocalTime, type SirHow, type SpecialReportCenter } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { CheckboxesField, ChoiceField, DateTextField, FormDialog, picked, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { initialFormState, type FormState } from "@/lib/form-state";
import { addSpecialEntry, decideSpecial, recordSpecial, startSpecial, withdrawSpecial } from "./actions";

type People = { id: string; name: string }[];
/** The day, time and person of a step: now, and the reader, to start with. */
type Step = { people: People; me: string | null; now: LocalTime };

/** One press: confirm, undo, or start a report. */
export function SpecialButton({ action, label, primary = false }: { action: (prev: FormState, form: FormData) => Promise<FormState>; label: string; primary?: boolean }) {
  const [state, send, pending] = useActionState(guardAction(action), initialFormState);
  return (
    <form action={send} className="contents">
      <Button type="submit" color={primary ? "primary" : undefined} loading={pending}>{label}</Button>
      {state.error && <PageNote role="alert" color="error" className="basis-full">{state.error}</PageNote>}
    </form>
  );
}

export const ConfirmSpecial = ({ id }: { id: string }) => <SpecialButton action={decideSpecial.bind(null, id, "confirm")} label={useWords().t.quality.special.confirm} primary />;
export const UndoSpecial = ({ id }: { id: string }) => <SpecialButton action={decideSpecial.bind(null, id, "undo")} label={useWords().t.quality.special.undo} />;
export const StartSpecial = ({ incidentId }: { incidentId: string }) => <SpecialButton action={startSpecial.bind(null, incidentId)} label={useWords().t.quality.special.start} />;

/** QA-05: not a special incident; the reason stays with it. */
export function NotNeededDialog({ id }: { id: string }) {
  const t = useWords().t.quality.special;
  return (
    <FormDialog trigger={<Button>{t.notNeeded}</Button>} title={t.notNeededTitle} description={t.notNeededText} action={decideSpecial.bind(null, id, "not-needed")} submitLabel={t.notNeeded}>
      {(v) => <TextAreaField label={t.reason} name="reason" defaultValue={v?.reason} maxLength={SIR_MAX.reason} rows={3} required />}
    </FormDialog>
  );
}

/** How, the day and time, and who: every step asks these. */
function StepFields({ v, step, how = "phone" }: { v: Record<string, string> | null; step: Step; how?: SirHow | false }) {
  const { t: words, terms } = useWords();
  const t = words.quality.special;
  const people = useMemo(() => Object.fromEntries(step.people.map((p) => [p.id, p.name])), [step.people]);
  const ways = useMemo(() => Object.fromEntries(SIR_HOW.map((h) => [h, terms.sirHow[h]])), [terms]);
  return (
    <>
      {how && <ChoiceField label={t.how} name="how" options={ways} defaultValue={v?.how ?? how} />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <DateTextField label={t.day} name="on" mode="pick" defaultValue={v?.on ?? step.now.day} max={step.now.day} required />
        <TextField label={t.time} name="time" type="time" defaultValue={v?.time ?? step.now.time} required />
      </div>
      <ChoiceField label={t.by} name="byId" options={people} defaultValue={v?.byId ?? step.me ?? step.people[0]?.id ?? ""} />
    </>
  );
}

/** QA-06: the first report, or the written report sent (with the centers it went to). */
export function RecordDialog({ id, kind, step, centers }: { id: string; kind: "first" | "sent"; step: Step; centers: SpecialReportCenter[] }) {
  const t = useWords().t.quality.special;
  const to = useMemo(() => Object.fromEntries(centers.map((c) => [c.id, c.name])), [centers]);
  return (
    <FormDialog
      trigger={<Button color={kind === "first" ? "primary" : undefined}>{kind === "first" ? t.recordIt : t.recordSent}</Button>}
      title={kind === "first" ? t.recordFirstTitle : t.recordSentTitle}
      description={kind === "first" ? t.recordFirstText : t.recordSentText}
      action={recordSpecial.bind(null, id, kind)}
      submitLabel={kind === "first" ? t.recordIt : t.recordSent}
    >
      {(v) => (
        <>
          {/* A written report most often goes by fax. */}
          <StepFields v={v} step={step} how={kind === "sent" ? "fax" : "phone"} />
          {kind === "sent" && centers.length > 1 && <CheckboxesField legend={t.sentTo} name="sentTo" options={to} checked={v ? picked(v.sentTo) : centers.map((c) => c.id)} />}
          {kind === "sent" && centers.length === 1 && <input type="hidden" name="sentTo" value={centers[0]!.id} />}
          <TextField label={t.refLabel} name="ref" defaultValue={v?.ref} maxLength={SIR_MAX.ref} />
        </>
      )}
    </FormDialog>
  );
}

/** QA-06: another agency told about it. */
export function OtherReportDialog({ id, step }: { id: string; step: Step }) {
  const { t: words, terms } = useWords();
  const t = words.quality.special;
  const agencies = useMemo(() => Object.fromEntries(SIR_AGENCIES.map((a) => [a, terms.sirAgency[a]])), [terms]);
  return (
    <FormDialog trigger={<Button>{t.add}</Button>} title={t.addOtherTitle} description={t.addOtherText} action={addSpecialEntry.bind(null, id, "agency")} submitLabel={t.add}>
      {(v) => (
        <>
          <ChoiceField label={t.agency} name="agency" options={agencies} defaultValue={v?.agency ?? "police"} />
          <TextField label={t.office} name="office" defaultValue={v?.office} hint={t.officeHint} maxLength={SIR_MAX.office} />
          <StepFields v={v} step={step} how={false} />
          <TextField label={t.number} name="number" defaultValue={v?.number} maxLength={SIR_MAX.number} />
        </>
      )}
    </FormDialog>
  );
}

/** QA-06: what the office learned after the written report, and how the center was told. */
export function UpdateDialog({ id, step }: { id: string; step: Step }) {
  const t = useWords().t.quality.special;
  return (
    <FormDialog trigger={<Button>{t.addUpdate}</Button>} title={t.addUpdateTitle} description={t.updatesText} action={addSpecialEntry.bind(null, id, "update")} submitLabel={t.addUpdate}>
      {(v) => (
        <>
          <TextAreaField label={t.learned} name="note" defaultValue={v?.note} maxLength={SIR_MAX.note} rows={4} required />
          <StepFields v={v} step={step} />
        </>
      )}
    </FormDialog>
  );
}

/** QA-06: withdrawn, with the reason and how the center was told. */
export function WithdrawDialog({ id, step }: { id: string; step: Step }) {
  const t = useWords().t.quality.special;
  return (
    <FormDialog
      trigger={<Button variant="link" className="px-0">{t.withdraw}</Button>}
      title={t.withdrawTitle}
      description={t.withdrawText}
      action={withdrawSpecial.bind(null, id)}
      submitLabel={t.withdraw}
      submitColor="error"
    >
      {(v) => (
        <>
          <TextAreaField label={t.reason} name="reason" defaultValue={v?.reason} maxLength={SIR_MAX.reason} rows={3} required />
          <StepFields v={v} step={step} />
        </>
      )}
    </FormDialog>
  );
}
