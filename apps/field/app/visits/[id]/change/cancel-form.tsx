"use client";

import { useState, useTransition } from "react";
import { Button, Field, FieldControl, FieldDescription, FieldError, FieldLabel, Heading, Textarea } from "@wizeworks/silicaui-react";
import type { VisitChangeScope } from "@tendline/contracts";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { FormModalBody, FormModalFoot, useFormModal } from "@tendline/ui/form-modal";
import { useWords } from "@/components/lang";
import { ScopeField } from "@/components/visit-booking";
import { cancelVisit } from "@/app/schedule/actions";

/** SCHED-06: cancel the visit, or it and its later repeats, with a reason. It says what that does first. */
export function CancelForm({ visitId, later, when, back }: { visitId: string; later: number; when: string; back: () => void }) {
  const { t } = useWords();
  const w = t.change;
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const [scope, setScope] = useState<VisitChangeScope>("one");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useFormModal(() => reason.trim() !== "");
  return (
    <>
      <FormModalBody>
      <Heading level={3} size={5}>{w.cancelHeading}</Heading>
      <p className="max-w-prose text-sm text-secondary">{w.cancelText}</p>
      <ScopeField later={later} scope={scope} onChange={setScope} />
      <Field invalid={missing}>
        <FieldLabel>{w.reason}</FieldLabel>
        <FieldControl
          render={<Textarea rows={2} />}
          value={reason}
          maxLength={500}
          onChange={(e) => {
            setReason(e.target.value);
            if (missing && e.target.value.trim()) setMissing(false);
          }}
          aria-invalid={missing || undefined}
        />
        <FieldDescription>{w.reasonHint}</FieldDescription>
        {missing && <FieldError match>{w.reasonNeeded}</FieldError>}
      </Field>
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={back}>{w.keep}</Button>
      <Button
        color="error"
        onClick={() => {
          if (!reason.trim()) return setMissing(true);
          setError(null);
          setOpen(true);
        }}
      >
        {w.cancel}
      </Button>
      </FormModalFoot>
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={w.cancelTitle}
        lines={[
          { tone: "main", result: scope === "later" ? w.cancelLaterResult(later) : w.cancelResult, detail: w.cancelDetail(when) },
          { tone: "none", result: w.nothingElse, detail: w.nothingElseDetail },
        ]}
        error={error}
        confirmLabel={w.cancel}
        pendingLabel={w.cancelling}
        cancelLabel={w.keep}
        loadingLabel={w.cancelling}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            setError(await cancelVisit(visitId, reason, scope, later));
          })
        }
      />
    </>
  );
}
