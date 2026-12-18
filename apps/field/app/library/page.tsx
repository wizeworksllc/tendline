import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { ContentKind, ContentRow } from "@tendline/contracts";
import { ChevronRight, MessageCircleQuestion, Newspaper } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { SavedCopy } from "./saved-copy";
import { getMyLibrary } from "./data";
import { getMyQuestions } from "./questions/data";
import { pinnedFirst } from "./order";
import { KindIcon, MarkBadge, rowMark } from "./marks";

type Words = Awaited<ReturnType<typeof getWords>>;

export async function generateMetadata() {
  return { title: (await getWords()).t.library.title };
}

/**
 * CONTENT-02, CONTENT-03: the announcements and library articles addressed to
 * this person, pinned first, then newest first (F21), each marked when it is new, changed or waits for
 * a confirmation. A phone reads one column; from 1024 px the two kinds sit side by side.
 */
export default async function LibraryPage() {
  const [list, w, asked] = await Promise.all([getMyLibrary(), getWords(), getMyQuestions()]);
  const { t } = w;
  // Someone who also publishes gets drafts and ended items in this list; a reader sees only what is out.
  const live = list.items.filter((x) => x.status === "live");
  const of = (kind: ContentKind) => pinnedFirst(live.filter((x) => x.kind === kind));

  return (
    <>
      <AppBar start={<BackLink href="/me" label={t.notices.backToMe} />} title={t.library.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <SavedCopy />
        {live.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Newspaper aria-hidden />} title={t.library.none} description={t.library.noneText} />
            </CardBody>
          </Card>
        ) : (
          <>
            <p className="max-w-prose text-sm text-secondary md:text-base">{t.library.lede}</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start md:gap-5">
              <Shelf title={t.library.announcements} empty={t.library.noAnnouncements} items={of("announcement")} w={w} />
              <Shelf title={t.library.library} empty={t.library.noArticles} items={of("article")} w={w} />
            </div>
          </>
        )}
        {/* CONTENT-10: questions to the office, under the shelves; the whole row opens them (D-64). */}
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

function Shelf({ title, empty, items, w }: { title: string; empty: string; items: ContentRow[]; w: Words }) {
  return (
    <Card>
      <CardBody className="gap-1 pb-2">
        <Heading level={2} size={6}>{title}</Heading>
        {items.length ? (
          <List className="-mx-1">
            {items.map((x) => (
              <ListRow key={x.id} className="p-0">
                <Item x={x} w={w} />
              </ListRow>
            ))}
          </List>
        ) : (
          <p className="py-2 text-sm text-secondary">{empty}</p>
        )}
      </CardBody>
    </Card>
  );
}

function Item({ x, w }: { x: ContentRow; w: Words }) {
  const { t, f } = w;
  const mark = rowMark(x, t.library);
  return (
    <Link href={`/library/${x.id}`} className="flex min-h-14 w-full items-start gap-3 rounded-field px-1 py-2.5 text-base-content no-underline hover:bg-base-200">
      <KindIcon kind={x.kind} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={x.unread || x.updated ? "font-semibold" : "font-medium"}>{x.title}</span>
        <span className="text-sm text-secondary">
          {x.publishAt ? t.library.published(f.shortDay(x.publishAt.day)) : null}
          {x.endsOn ? ` · ${t.library.until(f.shortDay(x.endsOn))}` : ""}
        </span>
        {(mark || x.pinned) && (
          <span className="flex flex-wrap gap-1.5">
            <MarkBadge mark={mark} />
            {x.pinned && (
              <Badge color="neutral" variant="soft" className="mt-1">
                {t.library.pinned}
              </Badge>
            )}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
    </Link>
  );
}
