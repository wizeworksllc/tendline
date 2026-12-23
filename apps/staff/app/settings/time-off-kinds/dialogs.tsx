"use client";

import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import type { TimeOffKind } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RowButton } from "@/components/settings/section";
import { addTimeOffKind, updateTimeOffKind } from "./actions";

function KindFields({ v, kind }: { v: Record<string, string> | null; kind?: TimeOffKind }) {
  const { lang } = useWords();
  const w = hoursWords(lang).offKinds;
  const own = !kind?.code;
  const [paid, setPaid] = useState((v?.paid ?? (kind ? (kind.paid ? "yes" : "no") : "yes")) === "yes");
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField label={w.name} name="name" defaultValue={v?.name ?? kind?.name ?? ""} required={own} maxLength={60} hint={own ? undefined : w.defaultName} />
      <TextField label={w.nameEs} name="nameEs" defaultValue={v?.nameEs ?? kind?.nameEs ?? ""} maxLength={60} hint={w.nameEsHint} />
      <ChoiceField label={w.paid} name="paid" options={w.paidOptions} defaultValue={paid ? "yes" : "no"} onChange={(x) => setPaid(x === "yes")} />
      {paid && <TextField label={w.code} name="earningCode" defaultValue={v?.earningCode ?? kind?.earningCode ?? ""} required mono maxLength={20} hint={w.codeHint} />}
      {kind && (
        <ChoiceField label={w.state} name="active" options={{ on: w.on, off: w.off }} defaultValue={v?.active ?? (kind.active ? "on" : "off")} hint={w.active} />
      )}
    </div>
  );
}

/** PTO-01: a kind of the agency's own. */
export function AddTimeOffKindDialog() {
  const { lang } = useWords();
  const w = hoursWords(lang).offKinds;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{w.add}</Button>} title={w.addTitle} action={addTimeOffKind} submitLabel={w.add}>
      {(v) => <KindFields v={v} />}
    </FormDialog>
  );
}

export function EditTimeOffKindDialog({ kind }: { kind: TimeOffKind }) {
  const { lang, t } = useWords();
  const w = hoursWords(lang).offKinds;
  const name = timeOffKindName(kind, lang);
  return (
    <FormDialog
      trigger={<RowButton>{name}</RowButton>}
      title={w.editTitle(name)}
      action={updateTimeOffKind.bind(null, kind.id)}
      submitLabel={t.common.save}
    >
      {(v) => <KindFields v={v} kind={kind} />}
    </FormDialog>
  );
}
