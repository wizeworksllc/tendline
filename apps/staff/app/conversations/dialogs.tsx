"use client";

import { Button } from "@wizeworks/silicaui-react";
import { Pencil, Plus, UserPlus } from "@tendline/ui/icons";
import { STAFF_MESSAGE_MAX } from "@tendline/contracts";
import { FormDialog, MultiSelectField, picked, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { addPeople, renameGroup, startConversation } from "./actions";

/** MSG-01: write to one colleague, or start a named group. */
export function StartDialog({ people }: { people: Record<string, string> }) {
  const w = useWords().t.chat;
  return (
    <FormDialog trigger={<Button color="primary"><Plus aria-hidden />{w.start}</Button>} title={w.startTitle} description={w.startText} action={startConversation} submitLabel={w.open}>
      {(v) => (
        <>
          <MultiSelectField label={w.to} name="staffIds" options={people} defaultValue={picked(v?.staffIds)} placeholder={w.toPick} />
          <TextField label={w.groupName} name="name" defaultValue={v?.name} maxLength={STAFF_MESSAGE_MAX.groupName} hint={w.groupNameHint} />
        </>
      )}
    </FormDialog>
  );
}

/** MSG-01: rename a group. */
export function RenameDialog({ id, name }: { id: string; name: string }) {
  const w = useWords().t.chat;
  return (
    <FormDialog trigger={<Button size="sm"><Pencil aria-hidden />{w.rename}</Button>} title={w.renameTitle} action={renameGroup.bind(null, id)} submitLabel={w.save}>
      {(v) => <TextField label={w.groupName} name="name" defaultValue={v?.name ?? name} maxLength={STAFF_MESSAGE_MAX.groupName} required />}
    </FormDialog>
  );
}

/**
 * MSG-01: more people in a group; they read it from the start. `pair` is the other
 * person in a one-to-one: there it starts a new named group instead (D-136).
 */
export function AddDialog({ id, people, pair }: { id: string; people: Record<string, string>; pair?: string }) {
  const w = useWords().t.chat;
  return (
    <FormDialog
      trigger={<Button size="sm"><UserPlus aria-hidden />{w.add}</Button>}
      title={pair ? w.addToPairTitle : w.addTitle}
      description={pair ? w.addToPairText(pair) : w.addText}
      action={addPeople.bind(null, id)}
      submitLabel={pair ? w.startGroup : w.add}
    >
      {(v) => (
        <>
          <MultiSelectField label={w.to} name="staffIds" options={people} defaultValue={picked(v?.staffIds)} placeholder={w.toPick} />
          {pair && <TextField label={w.groupName} name="name" defaultValue={v?.name} maxLength={STAFF_MESSAGE_MAX.groupName} required />}
        </>
      )}
    </FormDialog>
  );
}
