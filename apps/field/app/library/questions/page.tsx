import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows, type OfficeQuestion } from "@tendline/contracts";
import { MessageCircleQuestion } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { IndexFilters, ListRows, SortHead } from "@/components/list-parts";
import { NoneFound } from "@/components/none-found";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getMyQuestions } from "./data";

export async function generateMetadata() {
  return { title: (await getWords()).t.questions.title };
}

const SHOWS = ["all", "waiting", "answered"] as const; // slop-ok: the columns of this one table
const SORTS = ["question", "asked", "state"] as const; // slop-ok: the columns of this one table
/** The newest first. */
const START = "-asked";

/** CONTENT-10, D-159: the consultant's questions to the office and their answers: the search bar, then the table. Each row opens one (D-64). */
export default async function MyQuestionsPage({ searchParams }: { searchParams: Promise<{ show?: string; sort?: string }> }) {
  const [raw, list, today, { t, f }] = await Promise.all([searchParams, getMyQuestions(), readerToday(), getWords()]);
  const w = t.questions;
  const show = SHOWS.find((x) => x === raw.show) ?? "all";
  const isIn = (q: OfficeQuestion, x: (typeof SHOWS)[number]) => x === "all" || (x === "answered") === Boolean(q.answeredAt);
  const columns = {
    question: { key: "question", label: w.question, holds: "text" },
    asked: { key: "asked", label: w.askedHead, holds: "date" },
    state: { key: "state", label: w.state, holds: "status" },
  } satisfies Record<(typeof SORTS)[number], SortColumn>;
  const rows = sortRows(list.items.filter((q) => isIn(q, show)), listSort(raw.sort, SORTS, START), { question: (q) => q.question, asked: (q) => `${q.askedAt.day}T${q.askedAt.time}`, state: (q) => (q.answeredAt ? 1 : 0) });
  return (
    <ListSearch>
      <AppBar start={<BackLink href="/library" label={w.backToLibrary} />} title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede actions={<Link href="/library/questions/new" className="btn btn-primary">{w.ask}</Link>}>{w.lede}</PageLede>
        <IndexList
          toolbar={
            <IndexFilters
              find="findQuestion"
              filters={[{ key: "show", label: w.state, icon: "status", start: "all", options: SHOWS.map((x) => ({ value: x, label: w[x], count: list.items.filter((q) => isIn(q, x)).length })) }]}
              sorts={{ columns: Object.values(columns), start: START }}
            />
          }
        >
          <ListRows
            rows={rows.map((q) => ({ id: q.id, text: q.question }))}
            empty={list.items.length ? <NoneFound title={t.index.noMatch} text={t.index.noMatchText} /> : <NoneFound icon={<MessageCircleQuestion aria-hidden />} title={w.none} text={w.noneText} />}
          >
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <SortHead column={columns.question} start={START} />
                  <SortHead column={columns.asked} start={START} />
                  <SortHead column={columns.state} start={START} />
                  <RowOpenHead label={t.index.open} />
                </tr>
              </thead>
              <tbody>
                {rows.map((q) => (
                  <RowShown key={q.id} id={q.id}>
                  <tr className={`row-link-host ${ROW_ROOM}`}>
                    <th scope="row" className="w-full font-normal">
                      <Link href={`/library/questions/${q.id}`} className="row-link line-clamp-2 font-semibold">{q.question}</Link>
                    </th>
                    <td className="whitespace-nowrap">{f.label(f.dayTime(q.askedAt, today))}</td>
                    <td>{q.answeredAt ? <StateLabel text={w.answered} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}</td>
                    <RowOpen />
                  </tr>
                  </RowShown>
                ))}
              </tbody>
            </Table>
          </Card>
          </ListRows>
        </IndexList>
      </main>
    </ListSearch>
  );
}
