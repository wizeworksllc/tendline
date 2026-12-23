"use client";

import { Button } from "@wizeworks/silicaui-react";
import { DIAGNOSIS_NAME_MAX, type ClientDiagnosis } from "@tendline/contracts";
import { DateTextField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RemoveButton } from "@/components/remove-button";
import { archiveDiagnosis, saveDiagnosis } from "../../../people-actions";

/** CLIENT-09: add a diagnosis, or change one. */
export function DiagnosisDialog({ clientId, diagnosis }: { clientId: string; diagnosis?: ClientDiagnosis }) {
  const { t } = useWords();
  const w = t.clients.profile;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{diagnosis ? t.common.edit : w.add}</Button>}
      title={diagnosis ? w.editTitle : w.addTitle}
      description={w.text}
      action={saveDiagnosis.bind(null, clientId, diagnosis?.id ?? null)}
      submitLabel={diagnosis ? w.save : w.add}
    >
      {(v) => (
        <>
          <TextField label={w.diagnosis} name="name" defaultValue={v?.name ?? diagnosis?.name} maxLength={DIAGNOSIS_NAME_MAX} required />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={w.code} name="code" defaultValue={v?.code ?? diagnosis?.code} maxLength={8} mono hint={w.codeHint} />
            <DateTextField mode="type" label={w.diagnosedOn} name="diagnosedOn" defaultValue={v?.diagnosedOn ?? diagnosis?.diagnosedOn} />
          </div>
        </>
      )}
    </FormDialog>
  );
}

export function RemoveDiagnosisButton({ clientId, diagnosis }: { clientId: string; diagnosis: ClientDiagnosis }) {
  const { t } = useWords();
  const w = t.clients.profile;
  return (
    <RemoveButton
      label={t.common.remove}
      title={w.removeTitle(diagnosis.name)}
      confirmLabel={w.removeConfirm}
      pendingLabel={t.clients.field.removing}
      cancelLabel={w.removeKeep}
      impact={async () => ({
        lines: [
          { tone: "main" as const, result: w.removed, detail: w.removedText },
          { tone: "none" as const, result: w.nothingElse, detail: w.nothingElseText },
        ],
        error: null,
      })}
      remove={() => archiveDiagnosis(clientId, diagnosis.id)}
    />
  );
}
