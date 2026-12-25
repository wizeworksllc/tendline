import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { StateLabel } from "@/components/state-label";
import { ViewPanel } from "@/components/view-panel";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getQuestion } from "../data";
import { AnswerDialog, GuideButton } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.work.questions.title };
}

/**
 * CONTENT-10: one question and its answer. Owner and Operations answer here and can make the answer a
 * library guide; the asker reads the answer. A notice about a question opens here; the address holds only its id.
 */
export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [q, today, { t: words, f }] = await Promise.all([getQuestion(id), readerToday(), getWords()]);
  if (!q) notFound();
  const t = words.work.questions;
  const when = (x: NonNullable<typeof q.answeredAt>) => f.label(f.dayTime(x, today));

  const path = `/library/questions/${q.id}`;
  const guide = q.guideId && q.can.answer;
  return (
    <ViewPanel
      path={path}
      back="/library/questions"
      title={t.askField}
      badge={q.answeredAt ? <StateLabel text={t.answered} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}
      sub={`${q.askedBy.name} · ${when(q.askedAt)}`}
    >
      <SidePanelBody>
        <p className="whitespace-pre-line break-words">{q.question}</p>
        <SidePanelSection title={t.answer}>
          {q.answeredAt ? <p className="whitespace-pre-line break-words">{q.answer}</p> : <p className="text-secondary">{t.waitingText}</p>}
          {q.answeredAt && <SidePanelRows rows={[{ label: t.answeredBy, value: when(q.answeredAt) }, ...(q.answeredBy ? [{ label: t.answerer, value: q.answeredBy }] : [])]} />}
        </SidePanelSection>
        {q.can.guide && <GuideButton id={q.id} />}
        {guide && <p className="text-sm text-secondary">{t.guideMade}</p>}
      </SidePanelBody>
      {(guide || q.can.answer) && (
        <SidePanelFoot start={guide && <Link href={`/library/${q.guideId}/edit`} className="btn">{t.openGuide}</Link>}>
          {q.can.answer && <AnswerDialog id={q.id} answer={q.answer} />}
        </SidePanelFoot>
      )}
    </ViewPanel>
  );
}
