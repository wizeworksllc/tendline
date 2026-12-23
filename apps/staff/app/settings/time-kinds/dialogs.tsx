"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { TimeKind } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RowButton } from "@/components/settings/section";
import { addTimeKind, updateTimeKind } from "./actions";

function KindFields({ v, kind }: { v: Record<string, string> | null; kind?: TimeKind }) {
  const { lang } = useWords();
  const w = hoursWords(lang).kinds;
  // A default kind may keep Tendline's name; one of the agency's own needs its name.
  const own = !kind?.code;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField label={w.name} name="name" defaultValue={v?.name ?? kind?.name ?? ""} required={own} maxLength={60} hint={own ? undefined : w.defaultName} />
      <TextField label={w.nameEs} name="nameEs" defaultValue={v?.nameEs ?? kind?.nameEs ?? ""} maxLength={60} hint={w.nameEsHint} />
      <TextField label={w.code} name="earningCode" defaultValue={v?.earningCode ?? kind?.earningCode ?? ""} required mono maxLength={20} hint={w.codeHint} />
      {kind && (
        <ChoiceField label={w.state} name="active" options={{ on: w.on, off: w.off }} defaultValue={v?.active ?? (kind.active ? "on" : "off")} hint={w.active} />
      )}
    </div>
  );
}

/** TIME-01: a kind of the agency's own. */
export function AddTimeKindDialog() {
  const { lang } = useWords();
  const w = hoursWords(lang).kinds;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{w.add}</Button>} title={w.addTitle} action={addTimeKind} submitLabel={w.add}>
      {(v) => <KindFields v={v} />}
    </FormDialog>
  );
}

export function EditTimeKindDialog({ kind }: { kind: TimeKind }) {
  const { lang, t } = useWords();
  const w = hoursWords(lang).kinds;
  const name = timeKindName(kind, lang);
  return (
    <FormDialog
      trigger={<RowButton>{name}</RowButton>}
      title={w.editTitle(name)}
      action={updateTimeKind.bind(null, kind.id)}
      submitLabel={t.common.save}
    >
      {(v) => <KindFields v={v} kind={kind} />}
    </FormDialog>
  );
}
