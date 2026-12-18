"use client";

import { useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { INCIDENT_MAX, type IncidentKind } from "@tendline/contracts";
import { FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { saveKind, toggleKind } from "./actions";

/** QA-01: add a kind, or rename one the agency added. */
export function KindDialog({ kind }: { kind?: IncidentKind }) {
  const w = useWords().t.quality.kinds;
  return (
    <FormDialog
      trigger={<Button size={kind ? "sm" : undefined}>{kind ? w.rename : w.add}</Button>}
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
    <Button size="sm" disabled={pending} onClick={() => start(() => toggleKind(kind.id, !kind.active))}>
      {kind.active ? w.hide : w.show}
    </Button>
  );
}
