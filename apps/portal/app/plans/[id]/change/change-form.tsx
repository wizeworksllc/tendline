"use client";

import { useState, useTransition } from "react";
import { Alert, AlertContent, AlertTitle, Button, Field, FieldControl, FieldDescription, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { PLAN_CHANGE_NOTE_MAX } from "@tendline/contracts";
import { portalWords, type Lang } from "@tendline/i18n";
import { ActionFooter } from "@/components/action-footer";
import { askChange } from "./actions";
import { FieldMessage } from "@tendline/ui/field-message";

/** PORTAL-03: what the family wants changed, in their own words. */
export function ChangeForm({ lang, planId }: { lang: Lang; planId: string }) {
  const t = portalWords(lang);
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    if (!note.trim()) {
      setMissing(true);
      return;
    }
    setFailure(null);
    start(async () => {
      const message = await askChange(planId, note.trim()).catch(() => null);
      // A redirect means it was sent; anything back is why it was not.
      setFailure(message ?? t.changeFailed);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {failure && (
        <Alert role="alert" color="error" variant="soft">
          <AlertContent>
            <AlertTitle>{failure}</AlertTitle>
          </AlertContent>
        </Alert>
      )}
      <Field {...(missing ? { status: "error" as const } : {})}>
        <FieldLabel>{t.changeLabel}</FieldLabel>
        <FieldControl
          render={<Textarea rows={6} />}
          value={note}
          maxLength={PLAN_CHANGE_NOTE_MAX}
          onValueChange={(v: string) => {
            setNote(v);
            if (missing) setMissing(false);
          }}
        />
        <FieldDescription>{t.changeHint}</FieldDescription>
        <FieldMessage>{missing ? t.changeMissing : null}</FieldMessage>
      </Field>
      {/* On a phone the button is fixed to the bottom; from 768 px it ends the form. */}
      <ActionFooter inline>
        <Button type="button" color="primary" size="lg" className="w-full md:w-auto md:px-10" loading={pending} onClick={submit}>
          {t.sendChange}
        </Button>
      </ActionFooter>
    </div>
  );
}
