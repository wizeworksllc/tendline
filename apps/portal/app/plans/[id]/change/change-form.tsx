"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useEffect, useState, useTransition } from "react";
import { AlertContent, AlertTitle, Button, Field, FieldControl, FieldDescription, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { PLAN_CHANGE_NOTE_MAX } from "@tendline/contracts";
import { portalWords, type Lang } from "@tendline/i18n";
import { FormModalBody, FormModalFoot, useFormModal } from "@tendline/ui/form-modal";
import { askChange } from "./actions";
import { FieldMessage } from "@tendline/ui/field-message";
import { guardAppUpdated, takeDraft } from "@tendline/ui/app-updated";

/** PORTAL-03: what the family wants changed, in their own words. A modal over the plan (D-152). */
export function ChangeForm({ lang, planId }: { lang: Lang; planId: string }) {
  const t = portalWords(lang);
  const [note, setNote] = useState("");
  const { leave } = useFormModal(() => note.trim() !== "");
  const [missing, setMissing] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // P07: the words typed before a release reloaded the page.
  useEffect(() => {
    const kept = takeDraft("note");
    if (kept) setNote(kept);
  }, []);

  function submit() {
    if (!note.trim()) {
      setMissing(true);
      requestAnimationFrame(() => document.getElementById("change-note")?.focus());
      return;
    }
    setFailure(null);
    start(async () => {
      let updated = false;
      const message = await askChange(planId, note.trim()).catch((e: unknown) => {
        // A release reached the server: "The app was updated", and the words wait for the reload.
        updated = guardAppUpdated(e, { note });
        return null;
      });
      // A redirect means it was sent; anything back is why it was not.
      if (!updated) setFailure(message ?? t.changeFailed);
    });
  }

  return (
    <>
      <FormModalBody>
      <p>{t.askChangeText}</p>
      {failure && (
        <PageNote role="alert" color="error">
          <AlertContent>
            <AlertTitle>{failure}</AlertTitle>
          </AlertContent>
        </PageNote>
      )}
      <Field {...(missing ? { status: "error" as const } : {})}>
        <FieldLabel>{t.changeLabel}</FieldLabel>
        <FieldControl
          id="change-note"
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
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.cancel}</Button>
        <Button type="button" color="primary" loading={pending} onClick={submit}>
          {t.sendChange}
        </Button>
      </FormModalFoot>
    </>
  );
}
