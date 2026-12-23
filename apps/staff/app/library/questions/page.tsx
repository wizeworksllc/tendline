import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { ALL_VIEW_PAGE, QUESTION_VIEWS, type QuestionView } from "@tendline/contracts";
import { MessageCircleQuestion } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexList } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { pageOf } from "@/lib/page-of";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { listQuestions } from "./data";
import { AskDialog } from "./dialogs";
import { QuestionFilters } from "./filters";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.work.questions.title };
}

/**
 * CONTENT-10: questions to the office. Owner and Operations see the waiting ones (oldest first), the answered
 * ones and their own; anyone else sees their own. D-64: the question is the row's one link.
 * D-131: which questions show is a filter that starts on Waiting, not a row of tabs.
 */
export default async function QuestionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const asked = QUESTION_VIEWS.find((v) => v === raw.view);
  const [list, today, { t: words, terms, f }] = await Promise.all([listQuestions(asked, pageOf(raw.page)), readerToday(), getWords()]);
  const t = words.work.questions;
  const view: QuestionView = list.office ? (asked ?? "open") : "mine";
  const views = list.office ? (["open", "answered", "mine", "all"] as const) : null;
  const who = list.office && view !== "mine";

  const results = (
    <>
      {list.items.length ? (
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{t.colQuestion}</th>
                {who && <th scope="col">{t.colWho}</th>}
                <th scope="col">{t.colAsked}</th>
                <th scope="col">{t.colState}</th>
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
                    {who && <td data-label={t.colWho} className="whitespace-nowrap">{q.askedBy.name}</td>}
                    <td data-label={t.colAsked} className="whitespace-nowrap tabular-nums">{when}</td>
                    <td>{q.answeredAt ? <StateLabel text={t.answered} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}</td>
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
      {view === "all" && <Pager page={list.page} pageSize={ALL_VIEW_PAGE} total={list.counts.all} />}
    </>
  );

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={t.title} description={list.office ? t.ledeOffice(list.counts.open) : t.ledeReader} actions={<AskDialog color="primary" />} />
      {/* D-143: the office's filter is the top of the list's card; a reader has no filter, so the list stands alone. */}
      {views ? <IndexList toolbar={<QuestionFilters views={views.map((v) => ({ value: v, label: terms.questionView[v], count: list.counts[v] }))} />}>{results}</IndexList> : results}
    </div>
  );
}
