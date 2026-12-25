import { EmptyState } from "@wizeworks/silicaui-react";
import { MessageCircleQuestion } from "@tendline/ui/icons";
import { SidePanelBody, SidePanelSection } from "@tendline/ui/side-panel";
import { StateLabel } from "@/components/state-label";
import { ViewPanel } from "@/components/view-panel";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getQuestion } from "../data";

export async function generateMetadata() {
  return { title: (await getWords()).t.questions.title };
}

/** CONTENT-10, D-152: one question and the office's answer. A notice about an answer opens here. */
export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [q, today, { t, f }] = await Promise.all([getQuestion(id), readerToday(), getWords()]);
  const w = t.questions;
  if (!q) {
    return (
      <ViewPanel path={`/library/questions/${id}`} back="/library/questions" title={w.notFound}>
        <SidePanelBody>
          <EmptyState icon={<MessageCircleQuestion aria-hidden />} title={w.notFound} description={w.notFoundText} />
        </SidePanelBody>
      </ViewPanel>
    );
  }
  return (
    <ViewPanel
      path={`/library/questions/${q.id}`}
      back="/library/questions"
      title={w.question}
      badge={q.answeredAt ? <StateLabel text={w.answered} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}
      sub={w.asked(f.dayTime(q.askedAt, today))}
    >
      <SidePanelBody>
        <p className="whitespace-pre-line break-words">{q.question}</p>
        <SidePanelSection title={w.answer}>
          {q.answeredAt ? (
            <>
              <p className="whitespace-pre-line break-words">{q.answer}</p>
              <span className="text-sm text-secondary">{w.answeredBy(f.dayTime(q.answeredAt, today), q.answeredBy)}</span>
            </>
          ) : (
            <p className="text-secondary">{w.waitingText}</p>
          )}
        </SidePanelSection>
      </SidePanelBody>
    </ViewPanel>
  );
}
