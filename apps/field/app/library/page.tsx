import Link from "next/link";
import { Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronRight, MessageCircleQuestion, Newspaper } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { getWords } from "@/lib/lang";
import { SavedCopy } from "./saved-copy";
import { getMyLibrary } from "./data";
import { getMyQuestions } from "./questions/data";
import { Shelves } from "./shelves";

export async function generateMetadata() {
  return { title: (await getWords()).t.library.title };
}

/**
 * CONTENT-02, CONTENT-03: the announcements and library articles addressed to
 * this person, pinned first, then newest first (F21), each marked when it is new, changed or waits for
 * a confirmation. D-131, D-159, the index page standard: one list, with the kind as a filter (Shelves).
 */
export default async function LibraryPage() {
  const [list, { t }, asked] = await Promise.all([getMyLibrary(), getWords(), getMyQuestions()]);
  // Someone who also publishes gets drafts and ended items in this list; a reader sees only what is out.
  const live = list.items.filter((x) => x.status === "live");

  return (
    <>
      <AppBar title={t.library.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        {live.length > 0 && <PageLede>{t.library.lede}</PageLede>}
        <SavedCopy />
        {live.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Newspaper aria-hidden />} title={t.library.none} description={t.library.noneText} />
            </CardBody>
          </Card>
        ) : (
          <Shelves items={live} />
        )}
        {/* CONTENT-10: questions to the office, under the list; the whole row opens them (D-64). */}
        <Card className="overflow-hidden">
          <CardBody className="p-0">
            <List aria-label={t.questions.title}>
              <ListRow className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                <MessageCircleQuestion aria-hidden className="size-5 shrink-0 text-primary" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link href="/library/questions" className="row-link font-semibold text-base-content no-underline">{t.questions.title}</Link>
                  <span className="text-sm text-secondary">{t.questions.rowLine(asked.items.filter((q) => !q.answeredAt).length)}</span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
              </ListRow>
            </List>
          </CardBody>
        </Card>
      </main>
    </>
  );
}
