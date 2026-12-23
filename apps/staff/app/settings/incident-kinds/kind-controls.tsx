"use client";

import { useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { INCIDENT_MAX, type IncidentKind } from "@tendline/contracts";
import { FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RowButton } from "@/components/settings/section";
import { saveKind, toggleKind } from "./actions";

/** QA-01: add a kind, or rename one the agency added: its row opens it, by the name it shows (`label`). */
export function KindDialog({ kind, label }: { kind?: IncidentKind; label?: string }) {
  const w = useWords().t.quality.kinds;
  return (
    <FormDialog
      trigger={kind ? <RowButton>{label}</RowButton> : <Button size="sm" className="max-sm:min-h-11">{w.add}</Button>}
      title={kind ? w.renameTitle : w.addTitle}
      description={w.addText}
      action={saveKind.bind(null, kind?.id ?? null)}
      submitLabel={kind ? w.rename : w.add}
      size="sm"
    >
      {(v) => (
        <>
          <TextField label={w.nameEn} name="nameEn" defaultValue={v?.nameEn ?? kind?.name?.en} required maxLength={INCIDENT_MAX.kindName} />
          <TextField label={w.nameEs} name="nameEs" defaultValue={v?.nameEs ?? kind?.name?.es} maxLength={INCIDENT_MAX.kindName} />
        </>
      )}
    </FormDialog>
  );
}

/** Hide a kind (incidents of that kind keep it), or show it again. */
export function KindToggle({ kind }: { kind: IncidentKind }) {
  const w = useWords().t.quality.kinds;
  const [pending, start] = useTransition();
  return (
    <Button size="sm" className="row-link-over max-sm:min-h-11" disabled={pending} onClick={() => start(() => toggleKind(kind.id, !kind.active))}>
      {kind.active ? w.hide : w.show}
    </Button>
  );
}
