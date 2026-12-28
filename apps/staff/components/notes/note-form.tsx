"use client";

import { startTransition, useActionState, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Combobox, EmptyState, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { NoteAnswer, NoteAnswers, NoteOptions } from "@tendline/contracts";
import { shortFields, unansweredFields } from "@tendline/domain";
import { guardAction } from "@tendline/ui/app-updated";
import { FormModalBody, FormModalFoot, useFormModal } from "@tendline/ui/form-modal";
import { refreshAfterClose } from "@tendline/ui/page-behind";
import { PageNote } from "@tendline/ui/page-note";
import { saveNote, startNote } from "@/app/notes/actions";
import { useWords } from "@/components/lang";
import { useOverPage } from "@/components/page-behind";
import { FieldPair } from "@/components/record-parts";
import { useMoveOn } from "@/components/view-panel";
import { initialFormState, type FormState } from "@/lib/form-state";
import { NoteFieldInput, noteFieldId } from "./note-field";
import type { NoteStart } from "./start";

/** `id`: the note's once it is saved, so a second try keeps to the same note. */
type Saved = FormState & { id?: string | null };

/**
 * VISIT-24, VISIT-36 (D-152): write a clinical note in a modal, or finish a draft. A new one starts with the individual,
 * their visit if it is about one, and the template; then the template's own fields. It is saved as a draft or submitted;
 * a submitted note never changes. Everything typed stays until the save works, and closing asks first.
 */
export function NoteForm({ options, client: from = "", start: first }: { options?: NoteOptions; client?: string; start: NoteStart | null }) {
  const { lang, t, f } = useWords();
  const w = t.clinicalNotes.form;
  const id = useId();
  const router = useRouter();
  const over = useOverPage();
  const moveOn = useMoveOn();
  const [client, setClient] = useState(first?.client.id ?? from);
  const [visit, setVisit] = useState(first?.visitId ?? "");
  const [template, setTemplate] = useState(first?.template.id ?? (options?.templates.length === 1 ? options.templates[0]!.id : ""));
  const [start, setStart] = useState(first);
  const [answers, setAnswers] = useState<NoteAnswers>(first?.answers ?? {});
  const [loading, setLoading] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  /** Submit was pressed: what is still empty is marked. */
  const [tried, setTried] = useState(false);
  const asked = useRef(0);

  const send = async (prev: Saved, form: FormData): Promise<Saved> => {
    const submit = form.get("intent") === "send";
    const saved = await saveNote({ id: prev.id ?? start!.id, client: start!.client.id, visit: start!.visitId, template: start!.template.id, answers: JSON.parse(String(form.get("answers"))) as NoteAnswers, submit });
    if (saved.error !== null) return { ...prev, id: saved.id, error: saved.error };
    setChanged(false);
    refreshAfterClose();
    // A draft finished from a page goes back to it; anything else opens the note.
    if (!options && over) router.back();
    else moveOn(`/notes/${saved.id}`);
    return { ...prev, id: saved.id, error: null };
  };
  const [state, run, pending] = useActionState(guardAction(send), initialFormState as Saved);
  const { leave } = useFormModal(() => changed);

  /** The form for what is chosen now. What was answered stays; what came from another person's plan does not. */
  async function load(next: { client: string; visit: string; template: string }) {
    const mine = ++asked.current;
    setRefused(null);
    setTried(false);
    if (!next.client || (!next.visit && !next.template)) {
      setStart(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const got = await startNote(next.client, next.template, next.visit).catch(() => null);
    if (mine !== asked.current) return;
    setLoading(false);
    setStart(got?.start ?? null);
    setRefused(got?.start ? null : (got?.error ?? t.visits.note.noTemplate));
    const fields = got?.start?.template.fields ?? [];
    setAnswers((now) => Object.fromEntries(Object.entries(now).filter(([key]) => fields.some((x) => x.key === key && x.kind !== "behaviors" && x.kind !== "plan_steps"))));
  }

  const fields = start?.template.fields ?? [];
  const unfinished = (given: NoteAnswers) => (start ? [...new Set([...unansweredFields(fields, given, start), ...shortFields(fields, given)])] : []);
  const missing = new Set(tried ? unfinished(answers).map((x) => x.key) : []);

  function answer(key: string, value: NoteAnswer | undefined) {
    setChanged(true);
    setAnswers((now) => {
      const next = { ...now };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!start || loading) return;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const intent = submitter?.value === "save" ? "save" : "send";
    // An answer of spaces is no answer.
    const given = Object.fromEntries(Object.entries(answers).filter(([, a]) => typeof a !== "string" || a.trim()));
    if (intent === "send") {
      setTried(true);
      const left = unfinished(given);
      if (left.length) {
        setAnswers(given);
        document.getElementById(noteFieldId(fields.find((x) => left.includes(x))!.key))?.scrollIntoView({ block: "center" });
        return;
      }
    }
    const data = new FormData();
    data.set("intent", intent);
    data.set("answers", JSON.stringify(given));
    startTransition(() => run(data));
  }

  if (options && (!options.clients.length || !options.templates.length)) {
    return (
      <FormModalBody>
        <EmptyState title={options.clients.length ? w.noTemplates : w.noOne} description={options.clients.length ? w.noTemplatesText : w.noOneText} />
      </FormModalBody>
    );
  }
  const people = (options?.clients ?? []).map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}` })).sort((a, b) => a.label.localeCompare(b.label, lang));
  const visits = (options?.visits ?? []).filter((v) => v.clientId === client);
  // Saved once already: the note is on file, so whom it is about and its template stay.
  const kept = !!state.id;
  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        {options ? (
          <>
            <FieldPair>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label id={`${id}-client`}>{w.individual}</Label>
                <Combobox
                  items={people}
                  value={people.find((p) => p.value === client) ?? null}
                  onValueChange={(next) => {
                    const to = (next as { value: string } | null)?.value ?? "";
                    setClient(to);
                    setVisit("");
                    void load({ client: to, visit: "", template });
                  }}
                  placeholder={w.chooseIndividual}
                  emptyMessage={t.visits.dialogs.clientEmpty}
                  aria-labelledby={`${id}-client`}
                  disabled={kept}
                  required
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor={`${id}-visit`}>{w.visit}</Label>
                <NativeSelect
                  id={`${id}-visit`}
                  value={visit}
                  disabled={kept || !visits.length}
                  onChange={(e) => {
                    setVisit(e.target.value);
                    void load({ client, visit: e.target.value, template });
                  }}
                >
                  <option value="">{w.noVisit}</option>
                  {visits.map((v) => (
                    <option key={v.id} value={v.id}>{`${f.label(f.shortDay(v.start.day))}, ${f.clock(v.start.time)}, ${v.service}`}</option>
                  ))}
                </NativeSelect>
              </div>
            </FieldPair>
            {/* A visit's service picks its template. */}
            {!visit && options.templates.length > 1 && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-template`}>{w.template}</Label>
                <NativeSelect
                  id={`${id}-template`}
                  value={template}
                  disabled={kept}
                  required
                  onChange={(e) => {
                    setTemplate(e.target.value);
                    void load({ client, visit, template: e.target.value });
                  }}
                >
                  <option value="" disabled>{w.chooseTemplate}</option>
                  {options.templates.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </NativeSelect>
              </div>
            )}
          </>
        ) : (
          <p className="font-semibold">{`${start!.client.firstName} ${start!.client.lastName}`}</p>
        )}
        {loading && <p role="status" className="text-sm text-secondary">{w.loading}</p>}
        {refused && <PageNote role="alert" color="error">{refused}</PageNote>}
        {start && !loading && (
          <>
            <p className="text-sm text-secondary">
              <span className="block">{t.clinicalNotes.template}</span>
              <span className="block">{t.clinicalNotes.version(start.template.name, start.template.version)}</span>
            </p>
            {fields.map((x) => (
              <NoteFieldInput key={x.key} field={x} value={answers[x.key]} plan={start} missing={missing.has(x.key)} onChange={(v) => answer(x.key, v)} />
            ))}
          </>
        )}
      </FormModalBody>
      {state.error && <PageNote role="alert" color="error" className="mx-4 mb-3 shrink-0 sm:mx-6">{state.error}</PageNote>}
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.common.cancel}</Button>
        <Button type="submit" value="save" disabled={pending || !start || loading}>{w.save}</Button>
        <Button type="submit" value="send" color="primary" loading={pending} disabled={!start || loading}>{w.submit}</Button>
      </FormModalFoot>
    </form>
  );
}
