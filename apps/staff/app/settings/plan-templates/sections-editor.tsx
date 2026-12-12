"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, Card, CardBody, Checkbox, Field, FieldControl, FieldDescription, FieldLabel, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { PLAN_SECTION_KINDS, PLAN_TEMPLATE_LIMITS as L, type PlanSectionKind, type PlanSectionTemplate } from "@tendline/contracts";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";

/** A section being edited. A new section gets its key from its title when the form is sent. */
interface Draft {
  id: string;
  key: string | null;
  /** The section is in the saved template, so plans may hold answers in it: its kind stays. */
  saved: boolean;
  title: string;
  kind: PlanSectionKind;
  hint: string;
  required: boolean;
  /** For steps: how many print on the card, as typed; blank for none. */
  onCard: string;
  targets: boolean;
  esTitle: string;
  esHint: string;
}

const toDraft = (s: PlanSectionTemplate): Draft => ({
  id: s.key,
  key: s.key,
  saved: true,
  title: s.title,
  kind: s.kind,
  hint: s.hint ?? "",
  required: s.required === true,
  onCard: s.onCard ? String(s.onCard) : "",
  targets: s.targets === true,
  esTitle: s.es?.title ?? "",
  esHint: s.es?.hint ?? "",
});

/** The sections as the API takes them. Keys stay; a new section's key comes from its title. */
function toSections(drafts: Draft[]): PlanSectionTemplate[] {
  const taken = new Set(drafts.flatMap((d) => (d.key ? [d.key] : [])));
  return drafts.map((d) => {
    let key = d.key;
    if (!key) {
      const base =
        d.title.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "s_$1").slice(0, 34) || "section";
      key = base;
      for (let n = 2; taken.has(key); n++) key = `${base}_${n}`;
      taken.add(key);
    }
    const section: PlanSectionTemplate = { key, title: d.title, kind: d.kind };
    if (d.hint.trim()) section.hint = d.hint;
    if (d.required) section.required = true;
    if (d.kind === "steps" && d.onCard.trim()) section.onCard = Number(d.onCard);
    if (d.kind === "rows" && d.targets) section.targets = true;
    if (d.esTitle.trim() || d.esHint.trim()) section.es = { title: d.esTitle, ...(d.esHint.trim() ? { hint: d.esHint } : {}) };
    return section;
  });
}

let next = 0;
const blank = (): Draft => ({ id: `new-${++next}`, key: null, saved: false, title: "", kind: "list", hint: "", required: false, onCard: "", targets: false, esTitle: "", esHint: "" });

/** CLIENT-03: the template's sections in order, each with its kind, hint, Spanish words and card or behavior use. */
export function SectionsEditor({ initial }: { initial: PlanSectionTemplate[] }) {
  const { t } = useWords();
  const w = t.settings.planTemplates;
  const [drafts, setDrafts] = useState<Draft[]>(() => (initial.length ? initial.map(toDraft) : [blank()]));
  // React resets the form after each save, and a dropdown then shows its first option:
  // the dropdowns are drawn again after each reset so they show the draft's kind.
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
      <input type="hidden" name="sections" value={JSON.stringify(toSections(drafts))} />
      <ol className="flex flex-col gap-3" aria-label={w.sectionsLegend}>
        {drafts.map((d, i) => (
          <li key={d.id}>
            <SectionRow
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
      {drafts.length < L.sections && (
        <Button type="button" className="self-start" onClick={() => setDrafts((all) => [...all, blank()])}>
          <Plus aria-hidden />
          {w.addSection}
        </Button>
      )}
    </div>
  );
}

function SectionRow({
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
  const { t } = useWords();
  const s = t.settings;
  const w = s.planTemplates;
  const name = d.title.trim() || w.unnamedSection(place);
  return (
    <Card>
      <CardBody className="gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold">{w.sectionN(place)}</span>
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
            <FieldLabel required>{w.title}</FieldLabel>
            <FieldControl value={d.title} maxLength={L.title} required autoComplete="off" onChange={(e) => onChange({ title: e.target.value })} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-kind`}>{w.kind}</Label>
            <NativeSelect
              key={resets}
              id={`${id}-kind`}
              value={d.kind}
              disabled={d.saved}
              aria-describedby={d.saved ? `${id}-locked` : undefined}
              onChange={(e) => onChange({ kind: e.target.value as PlanSectionKind })}
            >
              {PLAN_SECTION_KINDS.map((k) => (
                <option key={k} value={k}>{w.kinds[k]}</option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <p id={`${id}-locked`} className="text-sm text-secondary">{d.saved ? w.kindLocked : w.kindText[d.kind]}</p>
        <Field>
          <FieldLabel>{w.hint}</FieldLabel>
          <FieldControl value={d.hint} maxLength={L.hint} autoComplete="off" onChange={(e) => onChange({ hint: e.target.value })} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel>{w.esTitle}</FieldLabel>
            <FieldControl lang="es" value={d.esTitle} maxLength={L.title} autoComplete="off" onChange={(e) => onChange({ esTitle: e.target.value })} />
          </Field>
          <Field>
            <FieldLabel>{w.esHint}</FieldLabel>
            <FieldControl lang="es" value={d.esHint} maxLength={L.hint} autoComplete="off" onChange={(e) => onChange({ esHint: e.target.value })} />
          </Field>
        </div>
        {d.kind === "steps" && (
          <Field className="max-w-xs">
            <FieldLabel>{w.cardSteps}</FieldLabel>
            <FieldControl type="number" inputMode="numeric" min={1} max={L.onCard} step={1} value={d.onCard} onChange={(e) => onChange({ onCard: e.target.value })} />
            <FieldDescription>{w.cardStepsHint}</FieldDescription>
          </Field>
        )}
        {d.kind === "rows" && (
          <Checkbox checked={d.targets} onChange={(e) => onChange({ targets: e.target.checked })}>
            {w.targetsLabel}
          </Checkbox>
        )}
        <Checkbox checked={d.required} onChange={(e) => onChange({ required: e.target.checked })}>
          {w.requiredBefore}
        </Checkbox>
      </CardBody>
    </Card>
  );
}
