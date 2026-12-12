"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, Card, CardBody, Checkbox, Field, FieldControl, FieldDescription, FieldLabel, Label, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { NOTE_CHOICE_KINDS, NOTE_FIELD_KINDS, NOTE_TEMPLATE_LIMITS as L, type NoteField, type NoteFieldKind } from "@tendline/contracts";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";

/** A field being edited. A new field gets its key from its label when the form is sent. */
interface Draft {
  id: string;
  key: string | null;
  label: string;
  kind: NoteFieldKind;
  required: boolean;
  hint: string;
  options: string;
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
  options: (f.options ?? []).join("\n"),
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
    if (isChoice(d.kind)) field.options = d.options.split("\n");
    if (d.kind === "long_text" && d.minSentences.trim()) field.minSentences = Number(d.minSentences);
    return field;
  });
}

let next = 0;
const blank = (): Draft => ({ id: `new-${++next}`, key: null, label: "", kind: "short_text", required: false, hint: "", options: "", minSentences: "" });

/** VISIT-07: the template's fields in order, each with its kind, whether it is required, a hint and its options. */
export function FieldsEditor({ initial }: { initial: NoteField[] }) {
  const { t } = useWords();
  const w = t.settings.noteTemplates;
  const [drafts, setDrafts] = useState<Draft[]>(() => initial.map(toDraft));
  // React resets the form after each save. A dropdown then shows its first option, not the
  // kind in the draft, so the dropdowns are drawn again after each reset.
  const [resets, setResets] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const form = box.current?.closest("form");
    if (!form) return;
    const redraw = () => setResets((n) => n + 1);
    form.addEventListener("reset", redraw);
    return () => form.removeEventListener("reset", redraw);
  }, []);
  const change = (id: string, patch: Partial<Draft>) => setDrafts((all) => all.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const move = (i: number, by: -1 | 1) =>
    setDrafts((all) => {
      const out = [...all];
      [out[i], out[i + by]] = [out[i + by]!, out[i]!];
      return out;
    });

  return (
    <div ref={box} className="flex flex-col gap-3">
      <input type="hidden" name="fields" value={JSON.stringify(toFields(drafts))} />
      <ol className="flex flex-col gap-3" aria-label={w.fields}>
        {drafts.map((d, i) => (
          <li key={d.id}>
            <FieldRow
              draft={d}
              place={i + 1}
              resets={resets}
              onChange={(patch) => change(d.id, patch)}
              onUp={i > 0 ? () => move(i, -1) : null}
              onDown={i < drafts.length - 1 ? () => move(i, 1) : null}
              onRemove={drafts.length > 1 ? () => setDrafts((all) => all.filter((x) => x.id !== d.id)) : null}
            />
          </li>
        ))}
      </ol>
      {drafts.length < L.fields && (
        <Button type="button" className="self-start" onClick={() => setDrafts((all) => [...all, blank()])}>
          <Plus aria-hidden />
          {w.addField}
        </Button>
      )}
    </div>
  );
}

function FieldRow({
  draft: d,
  place,
  resets,
  onChange,
  onUp,
  onDown,
  onRemove,
}: {
  draft: Draft;
  place: number;
  resets: number;
  onChange: (patch: Partial<Draft>) => void;
  onUp: (() => void) | null;
  onDown: (() => void) | null;
  onRemove: (() => void) | null;
}) {
  const id = useId();
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.noteTemplates;
  const name = d.label.trim() || w.unnamedField(place);
  return (
    <Card>
      <CardBody className="gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold">{w.fieldN(place)}</span>
          <span className="flex gap-1">
            <Button type="button" variant="ghost" size="sm" className="max-sm:size-11" disabled={!onUp} onClick={onUp ?? undefined} aria-label={s.moveUp(name)}>
              <ArrowUp aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="sm" className="max-sm:size-11" disabled={!onDown} onClick={onDown ?? undefined} aria-label={s.moveDown(name)}>
              <ArrowDown aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="sm" className="max-sm:size-11" disabled={!onRemove} onClick={onRemove ?? undefined} aria-label={s.removeField(name)}>
              <Trash2 aria-hidden />
            </Button>
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <Field>
            <FieldLabel required>{w.label}</FieldLabel>
            <FieldControl value={d.label} maxLength={L.label} required autoComplete="off" onChange={(e) => onChange({ label: e.target.value })} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-kind`}>{w.kind}</Label>
            <NativeSelect key={resets} id={`${id}-kind`} value={d.kind} onChange={(e) => onChange({ kind: e.target.value as NoteFieldKind })}>
              {NOTE_FIELD_KINDS.map((k) => (
                <option key={k} value={k}>{terms.noteFieldKind[k]}</option>
              ))}
            </NativeSelect>
          </div>
        </div>
        {d.kind === "plan_steps" && <p className="text-sm text-secondary">{w.planStepsText}</p>}
        <Field>
          <FieldLabel>{w.hint}</FieldLabel>
          <FieldControl value={d.hint} maxLength={L.hint} autoComplete="off" onChange={(e) => onChange({ hint: e.target.value })} />
        </Field>
        {d.kind === "long_text" && (
          <Field className="max-w-xs">
            <FieldLabel>{w.minSentences}</FieldLabel>
            <FieldControl type="number" inputMode="numeric" min={1} max={L.minSentences} step={1} value={d.minSentences} onChange={(e) => onChange({ minSentences: e.target.value })} />
            <FieldDescription>{w.minSentencesHint}</FieldDescription>
          </Field>
        )}
        {isChoice(d.kind) && (
          <Field>
            <FieldLabel required>{w.options}</FieldLabel>
            <FieldControl render={<Textarea rows={4} />} value={d.options} onChange={(e) => onChange({ options: e.target.value })} />
            <FieldDescription>{w.optionsHint}</FieldDescription>
          </Field>
        )}
        <Checkbox checked={d.required} onChange={(e) => onChange({ required: e.target.checked })}>
          {w.requiredBefore}
        </Checkbox>
      </CardBody>
    </Card>
  );
}
