import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { QUESTION_VIEWS, questionSortStart, type QuestionSort, type QuestionView } from "@tendline/contracts";
import { MessageCircleQuestion } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexList, OpenCell, OpenHead } from "@tendline/ui/index-parts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { IndexFilters, ListFoot, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { listQuestions } from "./data";
import { AskDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.work.questions.title };
}

/**
 * CONTENT-10: questions to the office. Owner and Operations see the waiting ones (oldest first), the answered
 * ones and their own; anyone else sees their own. D-64: the question is the row's one link.
 * D-131, D-159, the index page standard: which questions show is a filter that starts on Waiting.
 */
export default async function QuestionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const asked = QUESTION_VIEWS.find((v) => v === raw.view);
  const [list, today, { t: words, terms, f }] = await Promise.all([listQuestions({ view: asked, sort: raw.sort, size: raw.size, page: raw.page }), readerToday(), getWords()]);
  const t = words.work.questions;
  const view: QuestionView = list.office ? (asked ?? "open") : "mine";
  const views = list.office ? QUESTION_VIEWS : null;
  const who = list.office && view !== "mine";

  const start = questionSortStart(view);
  const columns: Record<QuestionSort, SortColumn<QuestionSort>> = {
    asked: { key: "asked", label: t.colAsked, holds: "date" },
    question: { key: "question", label: t.colQuestion, holds: "text" },
    who: { key: "who", label: t.colWho, holds: "text" },
    state: { key: "state", label: t.colState, holds: "status" },
  };

  const results = (
    <>
      {list.items.length ? (
        <Card className="@container">
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <SortHead column={columns.question} start={start} />
                {who && <SortHead column={columns.who} start={start} />}
                <SortHead column={columns.asked} start={start} />
                <SortHead column={columns.state} start={start} />
                <OpenHead label={words.shared.index.open} />
              </tr>
            </thead>
            <tbody>
              {list.items.map((q) => {
                const when = f.label(f.dayTime(q.askedAt, today));
                return (
                  <tr key={q.id} className="row-link-host">
                    <th scope="row" className="w-full max-w-0 min-w-56 font-normal @max-xl:max-w-none">
                      <Link href={`/library/questions/${q.id}`} className="row-link line-clamp-2 font-semibold" aria-label={t.openQuestion(when)}>
                        {q.question}
                      </Link>
                    </th>
                    {who && (
                      <td className="whitespace-nowrap">
                        <span className="flex items-center gap-2">
                          <PersonAvatar name={q.askedBy.name} photoId={null} size="xs" label={false} className="flex-none" />
                          {q.askedBy.name}
                        </span>
                      </td>
                    )}
                    <td data-label={t.colAsked} className="whitespace-nowrap tabular-nums">{when}</td>
                    <td>{q.answeredAt ? <StateLabel text={t.answered} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}</td>
                    <OpenCell />
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<MessageCircleQuestion aria-hidden />} title={terms.questionView[view]} description={terms.questionViewEmpty[view]} />
          </CardBody>
        </Card>
      )}
      <ListFoot page={list.page} total={list.counts[view]} />
    </>
  );

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={t.title} description={list.office ? t.ledeOffice(list.counts.open) : t.ledeReader} actions={<AskDialog color="primary" />} />
      <IndexList
        toolbar={
          <IndexFilters
            filters={views ? [{ key: "view", label: t.shown, icon: "status", start: "open", options: [...views].map((v) => ({ value: v, label: terms.questionView[v], count: list.counts[v] })) }] : []}
            sorts={{ columns: Object.values(columns).filter((c) => who || c.key !== "who"), start }}
            find="findFilter"
          />
        }
      >
        {results}
      </IndexList>
    </div>
  );
}
