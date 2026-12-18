import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { PageHeader } from "@tendline/ui/page-header";
import { Definitions } from "@/components/definitions";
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
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/library">{words.office.library.title}</Link></li>
        <li><Link href="/library/questions">{t.title}</Link></li>
        <li><span aria-current="page">{t.askField}</span></li>
      </Breadcrumb>
      <PageHeader
        title={t.askField}
        description={q.answeredAt ? <StateLabel text={t.answered} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}
        actions={q.can.answer ? <AnswerDialog id={q.id} answer={q.answer} /> : undefined}
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardBody className="gap-2">
              <Heading level={2} size={5}>{t.askField}</Heading>
              <p className="max-w-prose whitespace-pre-line">{q.question}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="gap-2">
              <Heading level={2} size={5}>{t.answer}</Heading>
              {q.answeredAt ? <p className="max-w-prose whitespace-pre-line">{q.answer}</p> : <p className="text-secondary">{t.waitingText}</p>}
            </CardBody>
          </Card>
          {q.can.guide && <GuideButton id={q.id} />}
          {q.guideId && q.can.answer && (
            <p className="flex flex-wrap items-center gap-3 text-sm text-secondary">
              {t.guideMade}
              <Link href={`/library/${q.guideId}/edit`} className="btn">{t.openGuide}</Link>
            </p>
          )}
        </div>
        <Definitions
          rows={[
            [t.askedBy, q.askedBy.name],
            [t.asked, when(q.askedAt)],
            ...(q.answeredAt ? ([[t.answeredBy, when(q.answeredAt)]] as [string, string][]) : []),
            ...(q.answeredBy ? ([[t.answerer, q.answeredBy]] as [string, string][]) : []),
          ]}
        />
      </div>
    </div>
  );
}
