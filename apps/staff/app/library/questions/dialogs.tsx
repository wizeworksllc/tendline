"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useState, useTransition } from "react";
import { AlertDescription, Button } from "@wizeworks/silicaui-react";
import { QUESTION_MAX } from "@tendline/contracts";
import { FormDialog, TextAreaField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { answerQuestion, askQuestion, makeGuide } from "./actions";

/** CONTENT-10: a question to the office, from News and library or the questions page. */
export function AskDialog({ color }: { color?: "primary" }) {
  const t = useWords().t.work.questions;
  return (
    <FormDialog trigger={<Button color={color}>{t.ask}</Button>} title={t.askTitle} description={t.askText} action={askQuestion} submitLabel={t.send}>
      {(v) => <TextAreaField label={t.askField} name="question" defaultValue={v?.question} maxLength={QUESTION_MAX.question} required rows={4} />}
    </FormDialog>
  );
}

/** CONTENT-10: Owner and Operations answer, or change the answer. */
export function AnswerDialog({ id, answer }: { id: string; answer: string }) {
  const t = useWords().t.work.questions;
  return (
    <FormDialog
      trigger={<Button color={answer ? undefined : "primary"}>{answer ? t.changeAnswer : t.answerIt}</Button>}
      title={t.answerTitle}
      description={t.answerText}
      action={answerQuestion.bind(null, id)}
      submitLabel={t.answerIt}
    >
      {(v) => <TextAreaField label={t.answerField} name="answer" defaultValue={v?.answer ?? answer} maxLength={QUESTION_MAX.answer} required rows={8} />}
    </FormDialog>
  );
}

/** CONTENT-10: one action makes the answer a draft guide and opens it in the editor. A guide is a draft, so no confirm. */
export function GuideButton({ id }: { id: string }) {
  const t = useWords().t.work.questions;
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending} onClick={() => start(async () => setError(await makeGuide(id)))}>
          {pending ? t.makingGuide : t.makeGuide}
        </Button>
        <p className="max-w-prose text-sm text-secondary">{t.guideText}</p>
      </div>
      {error && (
        <PageNote color="error" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </PageNote>
      )}
    </div>
  );
}
