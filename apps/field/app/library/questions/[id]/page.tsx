import { Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { MessageCircleQuestion } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getQuestion } from "../data";

export async function generateMetadata() {
  return { title: (await getWords()).t.questions.title };
}

/** CONTENT-10: one question and the office's answer. A notice about an answer opens here. */
export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [q, today, { t, f }] = await Promise.all([getQuestion(id), readerToday(), getWords()]);
  const w = t.questions;
  return (
    <>
      <AppBar start={<BackLink href="/library/questions" label={w.backToQuestions} />} title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        {!q ? (
          <Card>
            <CardBody>
              <EmptyState icon={<MessageCircleQuestion aria-hidden />} title={w.notFound} description={w.notFoundText} />
            </CardBody>
          </Card>
        ) : (
          <>
            <Card>
              <CardBody className="gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Heading level={2} size={5}>{w.question}</Heading>
                  {q.answeredAt ? <StateLabel text={w.answered} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}
                </div>
                <p className="whitespace-pre-line">{q.question}</p>
                <span className="text-sm text-secondary">{w.asked(f.dayTime(q.askedAt, today))}</span>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="gap-2">
                <Heading level={2} size={5}>{w.answer}</Heading>
                {q.answeredAt ? (
                  <>
                    <p className="whitespace-pre-line">{q.answer}</p>
                    <span className="text-sm text-secondary">{w.answeredBy(f.dayTime(q.answeredAt, today), q.answeredBy)}</span>
                  </>
                ) : (
                  <p className="text-secondary">{w.waitingText}</p>
                )}
              </CardBody>
            </Card>
          </>
        )}
      </main>
    </>
  );
}
