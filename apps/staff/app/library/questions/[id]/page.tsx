import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardBody } from "@wizeworks/silicaui-react";
import { Definitions } from "@/components/definitions";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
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

  return (
    <article aria-labelledby="question-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: words.office.library.title, href: "/library" }, { label: t.title, href: "/library/questions" }, { label: t.askField }]} />
      <RecordHeader
        titleId="question-title"
        title={t.askField}
        badge={q.answeredAt ? <StateLabel text={t.answered} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}
        facts={`${q.askedBy.name} · ${when(q.askedAt)}`}
        actions={q.can.answer ? <AnswerDialog id={q.id} answer={q.answer} /> : undefined}
      />
      <RecordColumns
        main={
          <>
            <RecordSection id="asked-title" title={t.askField}>
              <CardBody>
                <p className="max-w-prose whitespace-pre-line">{q.question}</p>
              </CardBody>
            </RecordSection>
            <RecordSection id="answer-title" title={t.answer}>
              <CardBody>
                {q.answeredAt ? <p className="max-w-prose whitespace-pre-line">{q.answer}</p> : <p className="text-secondary">{t.waitingText}</p>}
              </CardBody>
            </RecordSection>
            {q.can.guide && <GuideButton id={q.id} />}
            {q.guideId && q.can.answer && (
              <p className="flex flex-wrap items-center gap-3 text-sm text-secondary">
                {t.guideMade}
                <Link href={`/library/${q.guideId}/edit`} className="btn">{t.openGuide}</Link>
              </p>
            )}
          </>
        }
        side={
          <RecordSection id="details-title" title={t.details} card={false}>
            <Definitions
              layout="stack"
              rows={[
                [t.askedBy, q.askedBy.name],
                [t.asked, when(q.askedAt)],
                ...(q.answeredAt ? ([[t.answeredBy, when(q.answeredAt)]] as [string, string][]) : []),
                ...(q.answeredBy ? ([[t.answerer, q.answeredBy]] as [string, string][]) : []),
              ]}
            />
          </RecordSection>
        }
      />
    </article>
  );
}
