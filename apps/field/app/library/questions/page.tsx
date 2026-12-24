import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { ChevronRight, MessageCircleQuestion } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getMyQuestions } from "./data";

export async function generateMetadata() {
  return { title: (await getWords()).t.questions.title };
}

/** CONTENT-10: the consultant's questions to the office and their answers. Each row opens one (D-64). */
export default async function MyQuestionsPage() {
  const [list, today, { t, f }] = await Promise.all([getMyQuestions(), readerToday(), getWords()]);
  const w = t.questions;
  return (
    <>
      <AppBar start={<BackLink href="/library" label={w.backToLibrary} />} title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede actions={<Link href="/library/questions/new" className="btn btn-primary">{w.ask}</Link>}>{w.lede}</PageLede>
        {list.items.length ? (
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.question}</th>
                  <th scope="col">{w.askedHead}</th>
                  <th scope="col">{w.state}</th>
                  <th className="@max-xl:hidden"><span className="sr-only">{w.question}</span></th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((q) => (
                  <tr key={q.id} className="row-link-host @max-xl:pe-10">
                    <th scope="row" className="w-full font-normal">
                      <Link href={`/library/questions/${q.id}`} className="row-link line-clamp-2 font-semibold">{q.question}</Link>
                    </th>
                    <td className="whitespace-nowrap">{f.label(f.dayTime(q.askedAt, today))}</td>
                    <td>{q.answeredAt ? <StateLabel text={w.answered} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}</td>
                    <td className="w-8 @max-xl:absolute @max-xl:end-4 @max-xl:top-1/2 @max-xl:-translate-y-1/2">
                      <ChevronRight aria-hidden className="size-4 text-secondary" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<MessageCircleQuestion aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
