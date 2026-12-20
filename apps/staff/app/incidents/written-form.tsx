"use client";

import { useId, useMemo, useState, useTransition } from "react";
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardBody,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  Heading,
  Label,
  NativeSelect,
  Textarea,
} from "@wizeworks/silicaui-react";
import {
  SIR_INJURIES,
  SIR_KINDS,
  SIR_KINDS_ANY_TIME,
  SIR_PARTS,
  SIR_WITNESSES_MAX,
  SIR_WRITTEN_MAX,
  sirMissing,
  type SirKind,
  type SirWritten,
  type SirWrittenView,
} from "@tendline/contracts";
import { DateField } from "@tendline/ui/date-field";
import { Check, CircleCheck, Copy, Plus, Trash2 } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { saveWritten } from "./actions";

const label = (x: { day: string; time: string }, f: ReturnType<typeof useWords>["f"], today: string) => f.label(f.dayTime(x, today));

/** One answer to copy, with its own Copy button that says Copied for a moment. */
function CopyLine({ n, name, value, words }: { n: number; name: string; value: string; words: { copyOne: string; copyName: (n: string) => string; copied: string } }) {
  const [done, setDone] = useState(false);
  return (
    <li className="flex items-start gap-3 border-b border-base-300 py-2 last:border-0">
      <span className="w-6 shrink-0 pt-0.5 text-end font-mono text-sm text-secondary tabular-nums">{n}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold">{name}</span>
        <span className="whitespace-pre-line text-sm break-words">{value || "None"}</span>
      </span>
      <Button
        size="sm"
        variant="ghost"
        aria-label={words.copyName(name)}
        onClick={async () => {
          await navigator.clipboard.writeText(value || "None");
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }}
      >
        {done ? <Check aria-hidden /> : <Copy aria-hidden />}
        {done ? words.copied : words.copyOne}
      </Button>
    </li>
  );
}

/**
 * D-102 part 2: the written special incident report. The answers start from
 * the incident and stay on the report. Copy answers and Download PDF use the
 * saved answers, so either saves first when something changed. Once sent, it
 * shows as it went and nothing changes.
 */
export function WrittenForm({ view: first, pdfHref }: { view: SirWrittenView; pdfHref: string }) {
  const { t: all, terms, f, lang } = useWords();
  const t = all.quality.special.report;
  const [view, setView] = useState(first);
  const [a, setA] = useState<SirWritten>(first.answers);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [pending, start] = useTransition();
  const id = useId();
  const today = view.now.day;
  const missing = sirMissing(a);
  const edit = view.canEdit;
  const set = (patch: Partial<SirWritten>) => {
    setA((was) => ({ ...was, ...patch }));
    setDirty(true);
    setSaved(false);
  };
  const toggleKind = (k: SirKind, on: boolean) => set({ kinds: SIR_KINDS.filter((x) => (x === k ? on : a.kinds.includes(x))), ...(k === "injury" && !on ? { injury: null } : {}) });

  /** Save, then do what was asked with the answers as saved. */
  const save = (then?: (v: SirWrittenView) => void) =>
    start(async () => {
      if (!edit || !dirty) {
        then?.(view);
        return;
      }
      const out = await saveWritten(view.id, a);
      if (out.error || !out.view) {
        setError(out.error);
        return;
      }
      setError(null);
      setView(out.view);
      setA(out.view.answers);
      setDirty(false);
      setSaved(true);
      then?.(out.view);
    });

  const kindBox = (k: SirKind) => (
    <Checkbox key={k} checked={a.kinds.includes(k)} onChange={(e) => toggleKind(k, e.target.checked)} color="primary">
      {terms.sirKind[k]}
    </Checkbox>
  );
  const people = view.people;
  const familyChoice = a.family ? a.family.contactId : a.noFamily ? "none" : "";
  const told = useMemo(() => view.contacts.map((c) => ({ id: c.id, text: `${c.name}, ${terms.contactRelationship[c.relationship as keyof typeof terms.contactRelationship] ?? c.relationship}` })), [view.contacts, terms]);
  const answered = SIR_PARTS.length - missing.length;
  const rec = view.records;

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Card className="min-w-0">
        <CardBody className="gap-6">
          {!edit && (
            <Alert color="info" variant="soft">
              <CircleCheck aria-hidden />
              <AlertDescription>{view.sent ? t.sentNote : t.draftNote}</AlertDescription>
            </Alert>
          )}
          <fieldset disabled={!edit} className="contents">
            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="mb-1 font-semibold">{t.kind}</legend>
              <span className="text-sm text-secondary">{t.kindHint}</span>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-semibold text-secondary">{t.anyTime}</span>
                  {SIR_KINDS.filter((k) => SIR_KINDS_ANY_TIME.includes(k)).map(kindBox)}
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-semibold text-secondary">{t.inCare}</span>
                  {SIR_KINDS.filter((k) => !SIR_KINDS_ANY_TIME.includes(k)).map(kindBox)}
                </div>
              </div>
              {a.kinds.includes("injury") && (
                <div className="flex flex-col gap-1.5 md:max-w-md">
                  <Label htmlFor={`${id}-injury`}>{t.injury}</Label>
                  <NativeSelect id={`${id}-injury`} value={a.injury ?? ""} onChange={(e) => set({ injury: (e.target.value || null) as SirWritten["injury"] })}>
                    <option value="">{t.injuryPick}</option>
                    {SIR_INJURIES.map((x) => (
                      <option key={x} value={x}>{terms.sirInjury[x]}</option>
                    ))}
                  </NativeSelect>
                </div>
              )}
            </fieldset>

            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm font-semibold">{t.occurred}</dt>
                <dd>{label(view.occurredAt, f, today)}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm font-semibold">{t.learned}</dt>
                <dd>{label(view.learnedAt, f, today)}</dd>
                <dd className="text-sm text-secondary">{t.learnedHint}</dd>
              </div>
            </dl>

            <Field>
              <FieldLabel required>{t.place}</FieldLabel>
              <FieldControl render={<input className="input" />} value={a.place} onChange={(e) => set({ place: e.target.value })} maxLength={SIR_WRITTEN_MAX.text} autoComplete="off" />
            </Field>
            <Field>
              <FieldLabel required>{t.what}</FieldLabel>
              <FieldControl render={<Textarea rows={5} />} value={a.whatHappened} onChange={(e) => set({ whatHappened: e.target.value })} maxLength={SIR_WRITTEN_MAX.text} />
              <FieldDescription>{t.fromReport(rec.reportedBy)}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel required>{t.treatment}</FieldLabel>
              <FieldControl render={<Textarea rows={3} />} value={a.treatment} onChange={(e) => set({ treatment: e.target.value })} maxLength={SIR_WRITTEN_MAX.text} />
              <FieldDescription>{t.treatmentHint}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel>{t.others}</FieldLabel>
              <FieldControl render={<Textarea rows={2} />} value={a.others} onChange={(e) => set({ others: e.target.value })} maxLength={SIR_WRITTEN_MAX.text} />
            </Field>
            <Field>
              <FieldLabel>{t.perpetrator}</FieldLabel>
              <FieldControl render={<Textarea rows={2} />} value={a.perpetrator} onChange={(e) => set({ perpetrator: e.target.value })} maxLength={SIR_WRITTEN_MAX.text} />
              <FieldDescription>{t.perpetratorHint}</FieldDescription>
            </Field>

            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="mb-1 font-semibold">{t.witnesses}</legend>
              {a.witnesses.map((w, i) => (
                <div key={i} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <Field>
                    <FieldLabel>{t.witnessName}</FieldLabel>
                    <FieldControl render={<input className="input" />} value={w.name} onChange={(e) => set({ witnesses: a.witnesses.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} maxLength={SIR_WRITTEN_MAX.name} autoComplete="off" />
                  </Field>
                  <Field>
                    <FieldLabel>{t.witnessContact}</FieldLabel>
                    <FieldControl render={<input className="input" />} value={w.contact} onChange={(e) => set({ witnesses: a.witnesses.map((x, j) => (j === i ? { ...x, contact: e.target.value } : x)) })} maxLength={SIR_WRITTEN_MAX.contact} autoComplete="off" />
                  </Field>
                  <Button variant="ghost" aria-label={t.removeWitness(i + 1)} onClick={() => set({ witnesses: a.witnesses.filter((_, j) => j !== i) })}>
                    <Trash2 aria-hidden />
                    {t.remove}
                  </Button>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {a.witnesses.length < SIR_WITNESSES_MAX && (
                  <Button onClick={() => set({ witnesses: [...a.witnesses, { name: "", contact: "" }], noWitnesses: false })}>
                    <Plus aria-hidden />
                    {t.addWitness}
                  </Button>
                )}
                {!a.witnesses.length && (
                  <Checkbox checked={a.noWitnesses} onChange={(e) => set({ noWitnesses: e.target.checked })} color="primary">
                    {t.noWitnesses}
                  </Checkbox>
                )}
              </div>
            </fieldset>

            <Field>
              <FieldLabel required>{t.actions}</FieldLabel>
              <FieldControl render={<Textarea rows={4} />} value={a.actions} onChange={(e) => set({ actions: e.target.value })} maxLength={SIR_WRITTEN_MAX.text} />
            </Field>

            <div className="flex flex-col gap-1.5">
              <span className="font-semibold">{t.agencies}</span>
              {view.agencies.length ? (
                <ul className="flex flex-col gap-1 text-sm">
                  {view.agencies.map((e) => (
                    <li key={e.id}>
                      <span className="font-semibold">{e.agency === "other" ? e.office : terms.sirAgency[e.agency!]}</span>
                      <span className="text-secondary">{` · ${label(e.at, f, today)} · ${e.by.name}${e.number ? ` · ${e.number}` : ""}`}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-secondary">{t.agenciesNone}</p>
              )}
            </div>

            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="mb-1 font-semibold">{t.family}</legend>
              <NativeSelect
                aria-label={t.family}
                className="md:max-w-md"
                value={familyChoice}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) set({ family: null, noFamily: false });
                  else if (v === "none") set({ family: null, noFamily: true });
                  else set({ family: { contactId: v, on: a.family?.on ?? today, time: a.family?.time ?? view.now.time, byId: a.family?.byId ?? people[0]?.id ?? "" }, noFamily: false });
                }}
              >
                <option value="">{t.familyPick}</option>
                {told.map((c) => (
                  <option key={c.id} value={c.id}>{c.text}</option>
                ))}
                <option value="none">{t.noFamily}</option>
              </NativeSelect>
              {a.family && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <Label id={`${id}-day`}>{t.familyDay}</Label>
                    <DateField mode="pick" lang={lang} labelledBy={`${id}-day`} value={a.family.on} max={today} onValueChange={(on) => set({ family: { ...a.family!, on } })} />
                  </div>
                  <Field>
                    <FieldLabel>{t.familyTime}</FieldLabel>
                    <FieldControl render={<input className="input" />} type="time" value={a.family.time} onChange={(e) => set({ family: { ...a.family!, time: e.target.value } })} />
                  </Field>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${id}-by`}>{t.familyBy}</Label>
                    <NativeSelect id={`${id}-by`} value={a.family.byId} onChange={(e) => set({ family: { ...a.family!, byId: e.target.value } })}>
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              )}
            </fieldset>
          </fieldset>

          {error && (
            <Alert role="alert" color="error" variant="soft">
              {error}
            </Alert>
          )}
          {/* What is still missing, and the three ways out: copy, print, save. */}
          <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap items-center justify-between gap-3 border-t border-base-300 bg-base-100 px-6 py-4 max-sm:bottom-16">
            <p className="text-sm" role="status">
              <span className="font-semibold">{t.progress(answered, SIR_PARTS.length)}</span>
              {missing.length > 0 && <span className="text-secondary">{` · ${t.missing(missing.map((p) => terms.sirPart[p]).join(", "))}`}</span>}
              {saved && !dirty && <span className="text-secondary">{` · ${t.saved}`}</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button loading={pending && copyOpen} onClick={() => save(() => setCopyOpen(true))}>{t.copy}</Button>
              <Button onClick={() => save(() => window.open(pdfHref, "_blank", "noopener"))}>{t.pdf}</Button>
              {edit && <Button color="primary" loading={pending} disabled={!dirty} onClick={() => save()}>{t.save}</Button>}
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-col gap-6">
        <Card>
          <CardBody className="gap-3">
            <Heading level={2} size={5}>{t.answers}</Heading>
            <ul className="flex flex-col gap-2">
              {SIR_PARTS.map((p) => {
                const done = !missing.includes(p);
                return (
                  <li key={p} className="flex items-center gap-2 text-sm">
                    <span aria-hidden className={`flex size-5 items-center justify-center rounded-full ${done ? "bg-success/15 text-success" : "border border-base-300"}`}>
                      {done && <Check className="size-3.5" />}
                    </span>
                    <span className={done ? "" : "text-secondary"}>{terms.sirPart[p]}</span>
                    <span className="sr-only">{done ? t.partDone : t.partMissing}</span>
                  </li>
                );
              })}
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="gap-3">
            <Heading level={2} size={5}>{t.records}</Heading>
            <dl className="flex flex-col gap-2 text-sm">
              {(
                [
                  [t.rec.agency, rec.agency.name],
                  [t.rec.address, rec.agency.address],
                  [t.rec.phone, rec.agency.phone],
                  [t.rec.vendorNo, rec.vendorNumbers.map((v) => `${v.number} (${v.center})`).join(", ") || null],
                  [t.rec.individual, rec.client.name],
                  [t.rec.dob, f.date(rec.client.dob)],
                  [t.rec.uci, rec.client.uci],
                  [t.rec.center, rec.client.center],
                  [t.rec.reportedBy, rec.reportedBy],
                ] as const
              ).map(([name, value]) => (
                <div key={name} className="flex flex-wrap justify-between gap-x-3">
                  <dt className="text-secondary">{name}</dt>
                  <dd className={`text-end ${value ? "" : "text-secondary"}`}>{value ?? t.notSet}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-secondary">{t.recordsHint}</p>
          </CardBody>
        </Card>
      </div>

      <Dialog
        open={copyOpen}
        onOpenChange={(open) => {
          setCopyOpen(open);
          setCopiedAll(false);
        }}
      >
        <DialogContent className="w-full sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t.copy}</DialogTitle>
          </DialogHeader>
          <DialogDescription>{t.copyText}</DialogDescription>
          <ol className="max-h-[60vh] overflow-y-auto">
            {view.copy.map((x, i) => (
              <CopyLine key={x.name} n={i + 1} name={x.name} value={x.value} words={t} />
            ))}
          </ol>
          <DialogFooter>
            <DialogClose>
              <Button variant="ghost" color="neutral">{t.close}</Button>
            </DialogClose>
            <Button
              color="primary"
              onClick={async () => {
                await navigator.clipboard.writeText(view.copy.map((x) => `${x.name}: ${x.value || "None"}`).join("\n"));
                setCopiedAll(true);
              }}
            >
              {copiedAll ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copiedAll ? t.copied : t.copyAll}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
