import Link from "next/link";
import { Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronRight, MessageCircleQuestion } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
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
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
          <Link href="/library/questions/new" className="btn btn-primary max-sm:w-full">{w.ask}</Link>
        </div>
        {list.items.length ? (
          <Card className="overflow-hidden">
            <CardBody className="p-0">
              <List aria-label={w.title}>
                {list.items.map((q) => (
                  <ListRow key={q.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <Link href={`/library/questions/${q.id}`} className="row-link line-clamp-2 font-semibold text-base-content no-underline">{q.question}</Link>
                      <span className="text-sm text-secondary">{w.asked(f.dayTime(q.askedAt, today))}</span>
                    </span>
                    {q.answeredAt ? <StateLabel text={w.answered} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                  </ListRow>
                ))}
              </List>
            </CardBody>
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
