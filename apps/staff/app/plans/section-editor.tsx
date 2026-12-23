"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, Fieldset, FieldsetLegend, Input, Label, Textarea } from "@wizeworks/silicaui-react";
import type { PlanRow, PlanSectionTemplate, PlanSectionValue, PlanStep } from "@tendline/contracts";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "@tendline/ui/icons";
import { FormDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { saveSection } from "./actions";

/** Edit one section of a draft. The fields keep what was typed when a save is refused. */
export function SectionDialog({ planId, section, value }: { planId: string; section: PlanSectionTemplate; value: PlanSectionValue | undefined }) {
  const { t } = useWords();
  return (
    <FormDialog
      trigger={<Button size="sm" aria-label={t.common.editNamed(section.title)}>{t.common.edit}</Button>}
      title={t.common.editNamed(section.title)}
      {...(section.hint ? { description: section.hint } : {})}
      action={saveSection.bind(null, planId, section.key, section.kind)}
      submitLabel={t.clients.plans.saveSection}
      size={section.kind === "text" ? "md" : "lg"}
    >
      {() => <Editor section={section} value={value} />}
    </FormDialog>
  );
}

function Editor({ section, value }: { section: PlanSectionTemplate; value: PlanSectionValue | undefined }) {
  const { t } = useWords();
  const w = t.clients.plans;
  switch (section.kind) {
    case "text":
      return <TextEditor label={section.title} value={typeof value === "string" ? value : ""} />;
    case "list":
      return <Rows<string> label={section.title} noun={w.sectionNouns.line} start={Array.isArray(value) ? (value as string[]) : []} blank="" render={(v, set, i) => <ListLine value={v} set={set} n={i + 1} title={section.title} />} />;
    case "steps":
      return (
        <Rows<PlanStep>
          label={section.title}
          noun={w.sectionNouns.step}
          start={Array.isArray(value) ? (value as PlanStep[]) : []}
          blank={{ title: "", do: "", say: "" }}
          {...(section.onCard ? { note: w.onCardNote(section.onCard) } : {})}
          render={(v, set, i) => <StepFields value={v} set={set} n={i + 1} />}
        />
      );
    case "rows":
      return <Rows<PlanRow> label={section.title} noun={w.sectionNouns.row} start={Array.isArray(value) ? (value as PlanRow[]) : []} blank={{ label: "", detail: "" }} render={(v, set, i) => <RowFields value={v} set={set} n={i + 1} />} />;
  }
}

function TextEditor({ label, value }: { label: string; value: string }) {
  const id = useId();
  const [text, setText] = useState(value);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} name="text" rows={8} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
    </div>
  );
}

/**
 * A list the person can add to, reorder and trim. Each entry's fields repeat
 * the same names, so the form sends them in the order they show.
 */
function Rows<T>({
  label,
  noun,
  start,
  blank,
  note,
  render,
}: {
  label: string;
  /** The words for moving, removing and adding one entry. */
  noun: { moveUp: (n: number) => string; moveDown: (n: number) => string; remove: (n: number) => string; add: string };
  start: T[];
  blank: T;
  note?: string;
  render: (value: T, set: (v: T) => void, index: number) => React.ReactNode;
}) {
  const [rows, setRows] = useState(() => (start.length ? start : [blank]).map((v, i) => ({ key: i, v })));
  const [next, setNext] = useState(1000);
  // A new line takes the cursor, so typing goes into it and not onto the button.
  const [added, setAdded] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (added !== null) list.current?.querySelector<HTMLElement>(`[data-row="${added}"] input, [data-row="${added}"] textarea`)?.focus();
  }, [added]);
  const move = (i: number, by: number) =>
    setRows((all) => {
      const out = [...all];
      const [row] = out.splice(i, 1);
      out.splice(i + by, 0, row!);
      return out;
    });
  return (
    <div className="flex flex-col gap-3">
      {note && <p className="text-secondary">{note}</p>}
      <ol ref={list} className="flex flex-col gap-3" aria-label={label}>
        {rows.map((r, i) => (
          <li key={r.key} data-row={r.key} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">{render(r.v, (v) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, v } : x))), i)}</div>
            <div className="flex shrink-0 flex-col gap-0.5 sm:flex-row">
              <Button type="button" size="sm" variant="ghost" aria-label={noun.moveUp(i + 1)} disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp aria-hidden />
              </Button>
              <Button type="button" size="sm" variant="ghost" aria-label={noun.moveDown(i + 1)} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown aria-hidden />
              </Button>
              <Button type="button" size="sm" variant="ghost" aria-label={noun.remove(i + 1)} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}>
                <Trash2 aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setRows((all) => [...all, { key: next, v: blank }]);
            setAdded(next);
            setNext((n) => n + 1);
          }}
        >
          <Plus aria-hidden />
          {noun.add}
        </Button>
      </div>
    </div>
  );
}

function ListLine({ value, set, n, title }: { value: string; set: (v: string) => void; n: number; title: string }) {
  const { t } = useWords();
  return <Input name="item" value={value} onChange={(e) => set(e.target.value)} maxLength={300} aria-label={t.clients.plans.line(title, n)} autoComplete="off" className="w-full" />;
}

function StepFields({ value, set, n }: { value: PlanStep; set: (v: PlanStep) => void; n: number }) {
  const { t } = useWords();
  const w = t.clients.plans;
  const id = useId();
  return (
    <Fieldset className="grid grid-cols-1 gap-2">
      <FieldsetLegend>{w.step(n)}</FieldsetLegend>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-t`}>{w.stepTitle}</Label>
        <Input id={`${id}-t`} name="title" value={value.title} onChange={(e) => set({ ...value, title: e.target.value })} maxLength={80} autoComplete="off" />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-d`}>{w.do}</Label>
          <Textarea id={`${id}-d`} name="do" rows={2} value={value.do} onChange={(e) => set({ ...value, do: e.target.value })} maxLength={400} />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-s`}>{w.say}</Label>
          <Textarea id={`${id}-s`} name="say" rows={2} value={value.say} onChange={(e) => set({ ...value, say: e.target.value })} maxLength={400} />
        </div>
      </div>
    </Fieldset>
  );
}

function RowFields({ value, set, n }: { value: PlanRow; set: (v: PlanRow) => void; n: number }) {
  const { t } = useWords();
  const w = t.clients.plans;
  const id = useId();
  return (
    <Fieldset className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
      <FieldsetLegend className="sr-only">{w.row(n)}</FieldsetLegend>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-l`}>{w.label}</Label>
        <Input id={`${id}-l`} name="label" value={value.label} onChange={(e) => set({ ...value, label: e.target.value })} maxLength={120} autoComplete="off" />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-d`}>{w.detail}</Label>
        <Textarea id={`${id}-d`} name="detail" rows={2} value={value.detail} onChange={(e) => set({ ...value, detail: e.target.value })} maxLength={500} />
      </div>
    </Fieldset>
  );
}
