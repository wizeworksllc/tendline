import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MessageCircleQuestion } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { PageCrumbs, RecordHeader, RecordPage, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getQuestion } from "../data";

export async function generateMetadata() {
  return { title: (await getWords()).t.questions.title };
}

/** CONTENT-10, D-131: one question and the office's answer. A notice about an answer opens here. */
export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [q, today, { t, f }] = await Promise.all([getQuestion(id), readerToday(), getWords()]);
  const w = t.questions;
  const crumbs = [{ label: w.title, href: "/library/questions" }, { label: w.question }];
  if (!q) {
    return (
      <>
        <AppBar start={<BackLink href="/library/questions" label={w.backToQuestions} className="lg:hidden" />} crumb={<PageCrumbs items={crumbs} />} title={w.title} />
        <main className={`${PAGE} flex flex-col gap-page pb-28 md:max-w-3xl lg:pb-12`}>
          <Card>
            <CardBody>
              <EmptyState icon={<MessageCircleQuestion aria-hidden />} title={w.notFound} description={w.notFoundText} />
            </CardBody>
          </Card>
        </main>
      </>
    );
  }
  return (
    <RecordPage titleId="question-title" crumbs={crumbs}>
      <RecordHeader
        titleId="question-title"
        title={w.question}
        badge={q.answeredAt ? <StateLabel text={w.answered} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}
        facts={w.asked(f.dayTime(q.askedAt, today))}
      />
      <div className="flex min-w-0 flex-col gap-page md:max-w-3xl">
        <Card>
          <CardBody>
            <p className="whitespace-pre-line">{q.question}</p>
          </CardBody>
        </Card>
        <RecordSection id="answer" title={w.answer}>
          <CardBody className="gap-2">
            {q.answeredAt ? (
              <>
                <p className="whitespace-pre-line">{q.answer}</p>
                <span className="text-sm text-secondary">{w.answeredBy(f.dayTime(q.answeredAt, today), q.answeredBy)}</span>
              </>
            ) : (
              <p className="text-secondary">{w.waitingText}</p>
            )}
          </CardBody>
        </RecordSection>
      </div>
    </RecordPage>
  );
}
