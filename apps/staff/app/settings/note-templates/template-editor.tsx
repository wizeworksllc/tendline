"use client";

import { PageNote } from "@tendline/ui/page-note";
import { startTransition, useActionState, useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, Checkbox, Field, FieldControl, FieldDescription, FieldLabel, Heading, Label, List, ListRow, NativeSelect } from "@wizeworks/silicaui-react";
import { NOTE_CHOICE_KINDS, NOTE_TEMPLATE_LIMITS as L, type NoteField, type NoteFieldKind } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { ArrowDown, ArrowUp, ChevronLeft, GripVertical, Lock, Plus, Trash2, X } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { useWords } from "@/components/lang";
import { initialFormState, type FormState } from "@/lib/form-state";

/** A field being edited. A new field gets its key from its label when the template is saved. */
interface Draft {
  id: string;
  key: string | null;
  label: string;
  kind: NoteFieldKind;
  required: boolean;
  hint: string;
  options: string[];
  /** VISIT-07: the fewest sentences, as typed; blank for no rule. */
  minSentences: string;
}

const isChoice = (k: NoteFieldKind) => (NOTE_CHOICE_KINDS as readonly string[]).includes(k);

const toDraft = (f: NoteField): Draft => ({
  id: f.key,
  key: f.key,
  label: f.label,
  kind: f.kind,
  required: f.required,
  hint: f.hint ?? "",
  options: f.options ?? [],
  minSentences: f.minSentences ? String(f.minSentences) : "",
});

/** The fields as the API takes them. Keys stay; a new field's key comes from its label. */
function toFields(drafts: Draft[]): NoteField[] {
  const taken = new Set(drafts.flatMap((d) => (d.key ? [d.key] : [])));
  return drafts.map((d) => {
    let key = d.key;
    if (!key) {
      const base = d.label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "f_$1").slice(0, 34) || "field";
      key = base;
      for (let n = 2; taken.has(key); n++) key = `${base}_${n}`;
      taken.add(key);
    }
    const field: NoteField = { key, label: d.label, kind: d.kind, required: d.required };
    if (d.hint.trim()) field.hint = d.hint;
    if (isChoice(d.kind)) field.options = d.options;
    if (d.kind === "long_text" && d.minSentences.trim()) field.minSentences = Number(d.minSentences);
    return field;
  });
}

let next = 0;
const blank = (): Draft => ({ id: `new-${++next}`, key: null, label: "", kind: "short_text", required: false, hint: "", options: [], minSentences: "" });

/** What differs between a note template and a service log template. */
export interface TemplateWords {
  title: string;
  description: string;
  requiredBefore: string;
  minSentencesHint: string;
  /** The mark and the line on the field the template can't lose. */
  always?: string;
  alwaysText?: string;
}

/**
 * VISIT-07, VISIT-28 (D-145, D-146): a note or service log template on a page of its own, as two cards. The fields
 * on the left (2 parts), in the order consultants see them; the field picked on
 * the right (3 parts). On a phone the list comes first and a field opens on its
 * own. Saving makes a new version; what is already written keeps its own.
 * `name`: null for a service log template, which goes by its service. `locked`: the key of the field that always stays.
 */
export function TemplateEditor({
  name: named,
  fields,
  kinds,
  locked,
  words: s,
  save,
  done,
  crumbs,
}: {
  name: string | null;
  fields: readonly NoteField[];
  kinds: readonly NoteFieldKind[];
  locked?: string;
  words: TemplateWords;
  save: (prev: FormState, form: FormData) => Promise<FormState>;
  done: string;
  crumbs: React.ReactNode;
}) {
  const { t, terms } = useWords();
  const w = t.settings.noteTemplates;
  const router = useRouter();
  const [state, run, pending] = useActionState(guardAction(save), initialFormState);
  const [name, setName] = useState(named ?? "");
  const [drafts, setDrafts] = useState<Draft[]>(() => fields.map(toDraft));
  const [openId, setOpenId] = useState(drafts[0]?.id ?? "");
  /** On a phone: the field is open in place of the list. */
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);

  useEffect(() => {
    if (state.saved > 0) router.push(done);
  }, [state.saved, done, router]);

  const open = drafts.find((d) => d.id === openId) ?? drafts[0]!;
  const place = drafts.indexOf(open);
  const change = (id: string, patch: Partial<Draft>) => setDrafts((all) => all.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const moveTo = (id: string, to: number) =>
    setDrafts((all) => {
      const from = all.findIndex((d) => d.id === id);
      if (from < 0 || to < 0 || to >= all.length || from === to) return all;
      const out = [...all];
      out.splice(to, 0, ...out.splice(from, 1));
      return out;
    });
  const pick = (id: string) => {
    setOpenId(id);
    setPhoneOpen(true);
  };
  const add = () => {
    const d = blank();
    setDrafts((all) => [...all, d]);
    pick(d.id);
  };
  const remove = (id: string) => {
    const at = drafts.findIndex((d) => d.id === id);
    const rest = drafts.filter((d) => d.id !== id);
    setDrafts(rest);
    setOpenId(rest[Math.min(at, rest.length - 1)]!.id);
    setPhoneOpen(false);
  };
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Sent by hand, not as the form's action, so React does not clear what is typed when a save is refused.
    const form = new FormData(e.currentTarget);
    startTransition(() => run(form));
  };

  return (
    <form onSubmit={send} className="flex flex-col gap-page">
      <input type="hidden" name="name" value={name} />
      <input type="hidden" name="fields" value={JSON.stringify(toFields(drafts))} />
      <div className="flex flex-col gap-1.5">
        {crumbs}
        <PageHeader
          title={s.title}
          description={s.description}
          actions={
            <>
              <Link href={done} className="btn">{t.common.cancel}</Link>
              <Button type="submit" color="primary" loading={pending}>{w.saveVersion}</Button>
            </>
          }
        />
      </div>
      {state.error && (
        <PageNote role="alert" color="error">
          {state.error}
        </PageNote>
      )}
      <div className="flex flex-col gap-page lg:flex-row lg:items-start">
        <Card className={`w-full min-w-0 overflow-clip lg:min-w-[20rem] lg:grow-2 lg:basis-0 ${phoneOpen ? "max-lg:hidden" : ""}`}>
          {named !== null && (
            <div className="border-b border-base-300 p-4">
              <Field>
                <FieldLabel required>{w.templateName}</FieldLabel>
                <FieldControl value={name} maxLength={L.name} required autoComplete="off" onChange={(e) => setName(e.target.value)} />
              </Field>
            </div>
          )}
          <div className="flex flex-col gap-1 px-4 pb-2 pt-4">
            <div className="flex items-center justify-between gap-3">
              <Heading level={2} size={5}>{w.fields}</Heading>
              {drafts.length < L.fields && (
                <Button type="button" size="sm" className="shrink-0 max-sm:min-h-11" onClick={add}>
                  <Plus aria-hidden />
                  {w.addField}
                </Button>
              )}
            </div>
            <p className="text-sm text-secondary">{w.fieldsLede}</p>
          </div>
          <List className="gap-0.5 px-2 pb-3" aria-label={w.fields}>
            {drafts.map((d, i) => {
              const current = d.id === open.id;
              const label = d.label.trim() || w.fieldN(i + 1);
              const what = [terms.noteFieldKind[d.kind], isChoice(d.kind) ? d.options.filter(Boolean).join(", ") : d.hint].filter(Boolean).join(" · ");
              return (
                <ListRow
                  key={d.id}
                  draggable
                  onDragStart={(e) => {
                    setDragging(d.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    if (!dragging) return;
                    e.preventDefault();
                    if (dragging !== d.id) moveTo(dragging, i);
                  }}
                  onDragEnd={() => setDragging(null)}
                  className={`row-link-host items-center gap-1 rounded-field py-2 pe-3 ps-1 hover:bg-base-200 ${current ? "lg:bg-primary/10 lg:hover:bg-primary/10" : ""} ${dragging === d.id ? "opacity-50" : ""}`}
                >
                  <span aria-hidden className="flex size-9 shrink-0 cursor-grab items-center justify-center text-secondary">
                    <GripVertical className="size-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <button type="button" onClick={() => pick(d.id)} aria-current={current ? "true" : undefined} className="row-link truncate text-start font-semibold">
                      {label}
                    </button>
                    <span className="truncate text-sm text-secondary">{what}</span>
                  </span>
                  {d.key !== null && d.key === locked ? (
                    <Badge variant="soft" color="primary"><Lock aria-hidden />{s.always}</Badge>
                  ) : d.required ? <Badge variant="soft" color="primary">{w.required}</Badge> : <Badge variant="soft">{w.optional}</Badge>}
                </ListRow>
              );
            })}
          </List>
        </Card>
        <Card className={`min-w-0 overflow-clip lg:min-w-[22rem] lg:grow-3 lg:basis-0 ${phoneOpen ? "w-full" : "max-lg:hidden"}`}>
          <FieldCard
            key={open.id}
            draft={open}
            place={place + 1}
            kinds={kinds}
            words={s}
            locked={open.key !== null && open.key === locked}
            onChange={(patch) => change(open.id, patch)}
            onUp={place > 0 ? () => moveTo(open.id, place - 1) : null}
            onDown={place < drafts.length - 1 ? () => moveTo(open.id, place + 1) : null}
            onRemove={drafts.length > 1 && !(open.key !== null && open.key === locked) ? () => remove(open.id) : null}
            onBack={() => setPhoneOpen(false)}
          />
        </Card>
      </div>
    </form>
  );
}

function FieldCard({
  draft: d,
  place,
  kinds,
  words,
  locked,
  onChange,
  onUp,
  onDown,
  onRemove,
  onBack,
}: {
  draft: Draft;
  place: number;
  kinds: readonly NoteFieldKind[];
  words: TemplateWords;
  /** The field stays, required and with its name. */
  locked: boolean;
  onChange: (patch: Partial<Draft>) => void;
  onUp: (() => void) | null;
  onDown: (() => void) | null;
  onRemove: (() => void) | null;
  onBack: () => void;
}) {
  const id = useId();
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.noteTemplates;
  const name = d.label.trim() || w.unnamedField(place);
  const setOption = (i: number, v: string) => onChange({ options: d.options.map((o, j) => (j === i ? v : o)) });

  return (
    <div className="@container flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-base-300 py-2 pe-2 ps-2 lg:ps-5">
        <span className="flex min-w-0 items-center gap-1">
          <Button type="button" variant="ghost" size="sm" className="size-11 lg:hidden" onClick={onBack} aria-label={w.backToFields}>
            <ChevronLeft aria-hidden />
          </Button>
          <Heading level={2} size={5} className="truncate">{d.label.trim() || w.fieldN(place)}</Heading>
        </span>
        <span className="flex shrink-0 gap-1">
          <Button type="button" variant="ghost" size="sm" className="max-sm:size-11" disabled={!onUp} onClick={onUp ?? undefined} aria-label={s.moveUp(name)}>
            <ArrowUp aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="sm" className="max-sm:size-11" disabled={!onDown} onClick={onDown ?? undefined} aria-label={s.moveDown(name)}>
            <ArrowDown aria-hidden />
          </Button>
        </span>
      </div>
      <div className="flex flex-col gap-5 p-4 lg:p-5">
        {locked && <p className="flex items-start gap-2 text-sm text-secondary"><Lock aria-hidden className="mt-0.5 size-4 shrink-0" />{words.alwaysText}</p>}
        <div className="grid grid-cols-1 gap-4 @lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
          <Field>
            <FieldLabel required>{w.label}</FieldLabel>
            <FieldControl value={d.label} maxLength={L.label} disabled={locked} required autoComplete="off" onChange={(e) => onChange({ label: e.target.value })} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-kind`}>{w.kind}</Label>
            <NativeSelect id={`${id}-kind`} value={d.kind} disabled={locked} onChange={(e) => onChange({ kind: e.target.value as NoteFieldKind })}>
              {kinds.map((k) => (
                <option key={k} value={k}>{terms.noteFieldKind[k]}</option>
              ))}
            </NativeSelect>
          </div>
        </div>
        {d.kind === "plan_steps" && <p className="text-sm text-secondary">{w.planStepsText}</p>}
        {isChoice(d.kind) && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold">{w.options}</legend>
            <ol className="flex flex-col gap-2">
              {d.options.map((o, i) => (
                <li key={i} className="flex items-center gap-1">
                  <FieldControl
                    aria-label={w.optionLabel(i + 1)}
                    value={o}
                    maxLength={L.option}
                    autoComplete="off"
                    className="flex-1"
                    onChange={(e) => setOption(i, e.target.value)}
                  />
                  <Button type="button" variant="ghost" size="sm" aria-label={s.removeField(o.trim() || w.optionN(i + 1))} className="size-11 shrink-0" onClick={() => onChange({ options: d.options.filter((_, j) => j !== i) })}>
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ol>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {d.options.length < L.options && (
                <Button type="button" size="sm" className="max-sm:min-h-11" onClick={() => onChange({ options: [...d.options, ""] })}>
                  <Plus aria-hidden />
                  {w.addOption}
                </Button>
              )}
              <span className="text-sm text-secondary">{w.optionsHint}</span>
            </span>
          </fieldset>
        )}
        {d.kind === "long_text" && (
          <Field className="max-w-xs">
            <FieldLabel>{w.minSentences}</FieldLabel>
            <FieldControl type="number" inputMode="numeric" min={1} max={L.minSentences} step={1} value={d.minSentences} onChange={(e) => onChange({ minSentences: e.target.value })} />
            <FieldDescription>{words.minSentencesHint}</FieldDescription>
          </Field>
        )}
        <Field>
          <FieldLabel>{w.hint}</FieldLabel>
          <FieldControl value={d.hint} maxLength={L.hint} autoComplete="off" onChange={(e) => onChange({ hint: e.target.value })} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 pt-4">
          <Checkbox checked={d.required} disabled={locked} onChange={(e) => onChange({ required: e.target.checked })}>
            {words.requiredBefore}
          </Checkbox>
          {onRemove && (
            <Button type="button" size="sm" className="max-sm:min-h-11" onClick={onRemove}>
              <Trash2 aria-hidden />
              {w.removeFieldButton}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
