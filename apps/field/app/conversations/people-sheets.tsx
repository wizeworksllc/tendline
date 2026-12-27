"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDescription, Button, Field, FieldControl, FieldLabel, Input, Label, MultiSelect } from "@wizeworks/silicaui-react";
import { STAFF_MESSAGE_MAX } from "@tendline/contracts";
import { Pencil, UserPlus } from "@tendline/ui/icons";
import { FormSheet } from "@/components/form-sheet";
import { useWords } from "@/components/lang";
import { failedWords, withDeadline } from "@/lib/settle";
import { addPeople, renameGroup } from "./actions";

/**
 * MSG-01: more people in a group; they read it from the start. `pair` is the other
 * person in a one-to-one: there it starts a new named group instead, and opens it (D-136).
 */
export function AddPeople({ id, people, pair }: { id: string; people: { value: string; label: string }[]; pair?: string }) {
  const { t } = useWords();
  const w = t.chat;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function close() {
    setOpen(false);
    setPicked([]);
    setName("");
    setError(null);
  }
  async function save() {
    setSaving(true);
    setError(null);
    const done = await withDeadline(addPeople(id, picked, name)).catch((e: unknown) => ({ error: failedWords(e, t.outbox), open: null }));
    setSaving(false);
    if (done.error) return setError(done.error);
    close();
    if (done.open) router.push(`/conversations/${done.open}`);
    else router.refresh();
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <UserPlus aria-hidden />
        {w.add}
      </Button>
      <FormSheet
        open={open}
        onClose={close}
        title={pair ? w.addToPairTitle : w.addTitle}
        typed={picked.length > 0 || name !== ""}
        busy={saving}
        save={
          <Button color="primary" size="lg" onClick={() => void save()} loading={saving} className="max-md:w-full">
            {pair ? w.startGroup : w.add}
          </Button>
        }
      >
        <p className="text-secondary">{pair ? w.addToPairText(pair) : w.addText}</p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="add-people" className="font-semibold">{w.to}</Label>
          <MultiSelect id="add-people" items={people} value={picked} onValueChange={(v: unknown[]) => setPicked(v.map(String))} placeholder={w.toPick} color="primary" />
        </div>
        {pair && (
          <Field>
            <FieldLabel className="font-semibold">{w.groupName}</FieldLabel>
            <FieldControl render={<Input maxLength={STAFF_MESSAGE_MAX.groupName} />} value={name} autoComplete="off" onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)} />
          </Field>
        )}
        {error && (
          <PageNote color="error" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </PageNote>
        )}
      </FormSheet>
    </>
  );
}

/** MSG-01: rename a group. */
export function RenameGroup({ id, name: was }: { id: string; name: string }) {
  const { t } = useWords();
  const w = t.chat;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(was);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function close() {
    setOpen(false);
    setName(was);
    setError(null);
  }
  async function save() {
    setSaving(true);
    setError(null);
    const refused = await withDeadline(renameGroup(id, name)).catch((e: unknown) => failedWords(e, t.outbox));
    setSaving(false);
    if (refused) return setError(refused);
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        {w.rename}
      </Button>
      <FormSheet
        open={open}
        onClose={close}
        title={w.renameTitle}
        typed={name !== was}
        busy={saving}
        save={
          <Button color="primary" size="lg" onClick={() => void save()} loading={saving} className="max-md:w-full">
            {w.save}
          </Button>
        }
      >
        <Field>
          <FieldLabel className="font-semibold">{w.groupName}</FieldLabel>
          <FieldControl render={<Input maxLength={STAFF_MESSAGE_MAX.groupName} />} value={name} autoComplete="off" onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)} />
        </Field>
        {error && (
          <PageNote color="error" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </PageNote>
        )}
      </FormSheet>
    </>
  );
}
