"use client";

import { Button } from "@wizeworks/silicaui-react";
import { PLAN_REVIEW_NOTE_MAX, type PlanDetail, type PlanReviewers } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextAreaField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { answerChange, answerReview, askReview, removeReview } from "./actions";

/** CLIENT-02: ask a co-worker who writes plans, and already sees this client, to review the draft. */
export function AskReviewDialog({ plan, reviewers, again }: { plan: PlanDetail; reviewers: PlanReviewers["items"]; again: boolean }) {
  const { t } = useWords();
  const w = t.clients.plans.review;
  const options = Object.fromEntries(reviewers.map((r) => [r.id, r.supervisor ? w.yourSupervisor(r.name) : r.name]));
  return (
    <FormDialog
      trigger={<Button size="sm">{again ? w.askAgain : w.ask}</Button>}
      title={w.askTitle}
      description={w.askText}
      action={askReview.bind(null, plan.id)}
      submitLabel={w.ask}
    >
      {(sent) => <ChoiceField label={w.reviewer} name="reviewerId" options={options} defaultValue={sent?.reviewerId ?? plan.review?.reviewer.id ?? reviewers[0]!.id} />}
    </FormDialog>
  );
}

/** CLIENT-02: the reviewer passes the draft, with a note if they like. */
export function MarkReviewedDialog({ plan }: { plan: PlanDetail }) {
  const { t } = useWords();
  const w = t.clients.plans.review;
  return (
    <FormDialog
      trigger={<Button size="sm" color="primary">{w.markReviewed}</Button>}
      title={w.markReviewed}
      description={w.markReviewedText}
      action={answerReview.bind(null, plan.id, true)}
      submitLabel={w.markReviewed}
    >
      {(sent) => <TextAreaField label={w.noteOptional} name="note" defaultValue={sent?.note} maxLength={PLAN_REVIEW_NOTE_MAX} rows={3} />}
    </FormDialog>
  );
}

/** CLIENT-02: the reviewer sends the draft back with what to change. */
export function SendBackDialog({ plan }: { plan: PlanDetail }) {
  const { t } = useWords();
  const w = t.clients.plans.review;
  return (
    <FormDialog
      trigger={<Button size="sm">{w.sendBack}</Button>}
      title={w.sendBackTitle}
      description={w.sendBackText}
      action={answerReview.bind(null, plan.id, false)}
      submitLabel={w.sendBack}
    >
      {(sent) => <TextAreaField label={w.whatToChange} name="note" defaultValue={sent?.note} maxLength={PLAN_REVIEW_NOTE_MAX} rows={4} required />}
    </FormDialog>
  );
}

/** CLIENT-02: take the review request off the draft. */
export function RemoveReviewDialog({ plan }: { plan: PlanDetail }) {
  const { t } = useWords();
  const w = t.clients.plans.review;
  return (
    <FormDialog
      trigger={<Button size="sm">{w.remove}</Button>}
      title={w.removeTitle}
      description={w.removeText}
      action={removeReview.bind(null, plan.id)}
      submitLabel={w.remove}
    >
      {() => null}
    </FormDialog>
  );
}

/** CLIENT-02, PORTAL-03: the team called back or sent a new version. */
export function AnswerChangeDialog({ plan, requestId }: { plan: PlanDetail; requestId: string }) {
  const { t } = useWords();
  const w = t.clients.plans.changes;
  return (
    <FormDialog
      trigger={<Button size="sm">{w.answer}</Button>}
      title={w.answerTitle}
      description={w.answerText}
      action={answerChange.bind(null, plan.id, requestId)}
      submitLabel={w.answer}
    >
      {() => null}
    </FormDialog>
  );
}
