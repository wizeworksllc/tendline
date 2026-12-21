"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Button, Collapse, CollapseContent, CollapseTitle, Fieldset, FieldsetLegend, Progress } from "@wizeworks/silicaui-react";
import { DOCUMENT_MAX_BYTES, STAFF_REFERRAL_SOURCES, type ApiError, type KnownCoordinator, type LocalTime, type ReferralDetail, type ReferralDraft, type SamePerson } from "@tendline/contracts";
import { FileDrop } from "@tendline/ui/file-drop";
import { AlertTriangle, Plus } from "@tendline/ui/icons";
import { ChoiceField, DateTextField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { fullName } from "@/lib/clients";
import { fieldRefused, refused, typed, type FormState } from "@/lib/form-state";
import { postForm } from "@/lib/post-form";
import { useOpenLink } from "@/lib/use-open-link";
import { findSamePerson } from "./actions";
import { CoordinatorFields, MoreDetailFields, type CenterOption } from "./detail-dialogs";
import { ADD_PATH, OPEN, pick, referralPage } from "./referrals";

type Sent = Record<string, string> | null;

/** The choice for a coordinator the agency does not know yet. */
const NEW = "new";
/** A choice that stands for nothing yet, so the form asks. */
const NONE = "";

/** REF-08 (AI pack): what the PDF says goes only where nothing is typed yet. The language starts as English, so that is not typed. */
function fillFrom(draft: ReferralDraft, now: Record<string, string>): Record<string, string> {
  const own = Object.entries(now).filter(([key, value]) => value && !(key === "language" && value === "en" && draft.language));
  const read = Object.entries(draft).filter((x): x is [string, string] => x[1] !== null);
  return { ...Object.fromEntries(read), ...Object.fromEntries(own) };
}

/** D-117: someone with this name and birth date, or this UCI, is here already. Their page opens beside the form, which stays as typed. */
function SamePersonAlert({ found }: { found: SamePerson }) {
  const { t, f } = useWords();
  const w = t.clients.referrals.same;
  const { client, referral } = found;
  if (!client && !referral) return null;
  const [text, href] = client
    ? [w.client(fullName(client), f.date(client.dob)), `/individuals/${client.id}`]
    : [w.referral(fullName(referral!), f.dateShort(referral!.receivedAt.day)), referralPage(referral!.id)];
  return (
    <Alert color="warning" variant="soft" role="status" className="flex-wrap">
      <AlertTriangle aria-hidden />
      <AlertContent className="min-w-0 flex-1 basis-64">
        <AlertTitle>{w.title}</AlertTitle>
        <AlertDescription>{text}</AlertDescription>
      </AlertContent>
      <AlertActions>
        <a href={href} target="_blank" rel="noopener" className="btn btn-sm max-sm:min-h-11">{w.open}</a>
      </AlertActions>
    </Alert>
  );
}

function PersonFields({ v }: { v: Sent }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  const box = useRef<HTMLFieldSetElement>(null);
  const asked = useRef("");
  const [found, setFound] = useState<SamePerson | null>(null);

  async function look() {
    const form = box.current?.closest("form");
    if (!form) return;
    const { firstName = "", lastName = "", dob = "", uci = "" } = typed(new FormData(form));
    if (!firstName.trim() || !lastName.trim() || !dob) return setFound(null);
    const key = [firstName, lastName, dob, uci].join("\n");
    if (key === asked.current) return;
    asked.current = key;
    const same = await findSamePerson({ firstName, lastName, dob, uci: uci || null });
    // Only the answer to what is typed now counts.
    if (asked.current === key) setFound(same);
  }
  // The PDF can fill the name and the date by itself.
  useEffect(() => void look(), []);

  return (
    <Fieldset ref={box} className="flex flex-col gap-4 border-t border-base-200 pt-4" onBlur={() => void look()}>
      <FieldsetLegend className="float-left">{w.edit.person}</FieldsetLegend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextField label={k.firstName} name="firstName" defaultValue={v?.firstName} required maxLength={80} />
        <TextField label={k.lastName} name="lastName" defaultValue={v?.lastName} required maxLength={80} />
        <DateTextField mode="type" label={k.dob} name="dob" defaultValue={v?.dob} required />
      </div>
      <div aria-live="polite" className="empty:hidden">{found && <SamePersonAlert found={found} />}</div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ChoiceField label={k.service} name="service" options={{ [NONE]: w.chooseService, ...terms.serviceLong }} defaultValue={v?.service ?? NONE} />
        <TextField label={w.uciOptional} name="uci" defaultValue={v?.uci} mono maxLength={7} inputMode="numeric" hint={w.uciHint} />
      </div>
      <TextAreaField label={w.reasonForReferral} name="reason" defaultValue={v?.reason} maxLength={4000} rows={3} required />
    </Fieldset>
  );
}

const sameWords = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The Regional Center, then a coordinator the agency knows, or someone new. */
function WhoSentIt({ v, centers, coordinators }: { v: Sent; centers: CenterOption[]; coordinators: KnownCoordinator[] }) {
  const { t } = useWords();
  const w = t.clients.referrals;
  const [center, setCenter] = useState(v?.regionalCenterId ?? (centers.length === 1 ? centers[0]!.id : NONE));
  const known = coordinators.filter((c) => c.regionalCenterId === center);
  const [who, setWho] = useState(() => (v?.coordinatorName ? (coordinators.find((c) => c.regionalCenterId === center && sameWords(c.name, v.coordinatorName!))?.name ?? NEW) : NONE));
  // With nobody known at this center there is nothing to choose from.
  const pickOne = known.length > 0;
  const chosen = known.find((c) => c.name === who);
  return (
    <Fieldset className="flex flex-col gap-4 border-t border-base-200 pt-4">
      <FieldsetLegend className="float-left">{w.coordinator}</FieldsetLegend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ChoiceField
          label={t.clients.field.regionalCenter}
          name="regionalCenterId"
          options={{ ...(centers.length === 1 ? {} : { [NONE]: w.chooseCenter }), ...Object.fromEntries(centers.map((c) => [c.id, c.name])) }}
          defaultValue={center}
          onChange={(next) => {
            setCenter(next);
            setWho((now) => (now === NEW ? NEW : NONE));
          }}
        />
        {pickOne && (
          <ChoiceField
            label={w.coordinator}
            name="coordinator"
            options={{ [NONE]: w.chooseCoordinator, ...Object.fromEntries(known.map((c) => [c.name, c.name])), [NEW]: w.newCoordinator }}
            defaultValue={who}
            hint={chosen && (chosen.phone && chosen.email ? w.known : w.knownPart)}
            onChange={setWho}
          />
        )}
      </div>
      {chosen ? (
        <>
          <input type="hidden" name="coordinatorName" value={chosen.name} />
          <input type="hidden" name="coordinatorPhone" value={chosen.phone ?? ""} />
          <input type="hidden" name="coordinatorEmail" value={chosen.email ?? ""} />
        </>
      ) : (
        ((center && !pickOne) || who === NEW) && <CoordinatorFields v={v} />
      )}
    </Fieldset>
  );
}

/** The PDF from the email. It is kept with the referral; with the AI pack it is also read (REF-08), and staff check every field. */
function PdfField({ file, onFile, ai, onDraft }: { file: File | null; onFile: (file: File | null) => void; ai: boolean; onDraft: (draft: ReferralDraft) => void }) {
  const { lang, t } = useWords();
  const w = t.clients.referrals;
  const [reading, setReading] = useState<number | null>(null);
  const [answer, setAnswer] = useState<{ color: "success" | "warning"; text: string } | null>(null);
  const last = useRef<File | null>(null);

  async function choose(next: File | null) {
    last.current = next;
    onFile(next);
    setAnswer(null);
    if (!next || !ai) return setReading(null);
    const body = new FormData();
    body.set("file", next);
    setReading(0);
    const res = await postForm<(ReferralDraft & Partial<ApiError>) | null>("/referrals/read-pdf", body, (p) => last.current === next && setReading(p));
    // Another file, or none, was chosen while this one was read.
    if (last.current !== next) return;
    setReading(null);
    if (res?.status !== 200 || !res.body) return setAnswer({ color: "warning", text: w.readFailed });
    const filled = Object.values(res.body).filter((x) => x !== null).length;
    setAnswer(filled ? { color: "success", text: w.readDone(filled) } : { color: "warning", text: w.readNone });
    if (filled) onDraft(res.body);
  }

  return (
    <div className="flex flex-col gap-2">
      <FileDrop lang={lang} accept="application/pdf,.pdf" multiple={false} maxSize={DOCUMENT_MAX_BYTES} value={file ? [file] : []} onFilesChange={(next) => void choose(next.at(-1) ?? null)} title={w.pdf} hint={ai ? w.pdfHintAi : w.pdfHint} />
      {reading !== null && <Progress color="primary" {...(reading < 100 ? { value: reading } : {})} label={w.reading(file?.name ?? "")} />}
      <div aria-live="polite" className="empty:hidden">
        {answer && (
          <Alert color={answer.color} variant="soft" role="status">
            {answer.text}
          </Alert>
        )}
      </div>
    </div>
  );
}

interface Props {
  centers: CenterOption[];
  coordinators: KnownCoordinator[];
  now: LocalTime;
  ai: boolean;
}

function AddFields({ v: sent, file, onFile, centers, coordinators, now, ai }: Props & { v: Sent; file: File | null; onFile: (file: File | null) => void }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const top = useRef<HTMLDivElement>(null);
  // What the PDF filled in stands until the form is sent; then what was sent does.
  const [draft, setDraft] = useState<{ after: Sent; values: Record<string, string>; n: number } | null>(null);
  const v = draft && draft.after === sent ? draft.values : sent;
  const more = ["behaviors", "risks", "diagnosis", "school", "living", "city", "interpreter", "guardianName", "guardianPhone"].some((key) => v?.[key]);
  return (
    <>
      <div ref={top}>
        <PdfField
          file={file}
          onFile={onFile}
          ai={ai}
          onDraft={(read) => {
            const form = top.current?.closest("form");
            if (form) setDraft((d) => ({ after: sent, values: fillFrom(read, typed(new FormData(form))), n: (d?.n ?? 0) + 1 }));
          }}
        />
      </div>
      {/* A new draft builds the fields again, with what it filled in. */}
      <div key={draft?.n ?? 0} className="contents">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ChoiceField label={w.cameBy} name="source" options={pick(STAFF_REFERRAL_SOURCES, terms.referralSource)} defaultValue={v?.source ?? "email"} />
          <DateTextField mode="type" label={w.dateReceived} name="day" defaultValue={v?.day ?? now.day} required />
          <TextField label={w.timeReceived} name="time" type="time" defaultValue={v?.time ?? now.time} required />
        </div>
        <PersonFields v={v} />
        <WhoSentIt v={v} centers={centers} coordinators={coordinators} />
        <Collapse ghost open={more || undefined} className="border-t border-base-200">
          <CollapseTitle className="px-0">
            <span className="flex flex-col">
              <span className="font-semibold">{w.moreDetails}</span>
              <span className="text-sm font-normal text-secondary">{w.moreDetailsText}</span>
            </span>
          </CollapseTitle>
          <CollapseContent className="flex flex-col gap-4 px-0">
            <MoreDetailFields v={v} />
          </CollapseContent>
        </Collapse>
      </div>
    </>
  );
}

/** REF-03 (D-117): log a referral that came by email or phone, with its PDF. The 24-hour clock starts from when it came. */
export function AddReferralDialog(props: Props) {
  const { t } = useWords();
  const w = t.clients.referrals;
  const router = useRouter();
  const [open, setOpen] = useOpenLink(OPEN.add);
  const [file, setFile] = useState<File | null>(null);

  async function send(prev: FormState, form: FormData): Promise<FormState> {
    const missing = [
      ["service", w.chooseService],
      ["regionalCenterId", w.chooseCenter],
      ["coordinator", w.chooseCoordinator],
    ].filter(([name]) => form.get(name!) === NONE);
    if (missing.length) return fieldRefused(prev, form, Object.fromEntries(missing));
    if (file) form.set("file", file);
    const res = await postForm<(ReferralDetail & Partial<ApiError>) | null>(ADD_PATH, form, () => {});
    form.delete("file");
    if (res?.status !== 201 || !res.body) return refused(prev, form, res?.body?.error?.message ?? w.notSaved);
    router.push(referralPage(res.body.id));
    return { ...prev, error: null, saved: prev.saved + 1 };
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setFile(null);
      }}
      trigger={
        <Button color="primary">
          <Plus aria-hidden />
          {w.add}
        </Button>
      }
      title={w.add}
      description={w.addText}
      action={send}
      submitLabel={w.add}
      size="lg"
    >
      {(v) => <AddFields {...props} v={v} file={file} onFile={setFile} />}
    </FormDialog>
  );
}
