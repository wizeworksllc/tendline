import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronRight, MessagesSquare } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { listConversations } from "./data";

export async function generateMetadata() {
  return { title: (await getWords()).t.chat.title };
}

/**
 * MSG-01, MSG-03: the person's conversations, newest message first, each with its unread count.
 * No message's words show here: opening one is what reads them (MSG-02). Each row opens one (D-64).
 */
export default async function ConversationsPage() {
  const [list, today, { t, f }] = await Promise.all([listConversations(), readerToday(), getWords()]);
  const w = t.chat;
  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
          <Link href="/conversations/new" className="btn btn-primary max-sm:w-full">{w.start}</Link>
        </div>
        {list.items.length ? (
          <Card className="overflow-hidden">
            <CardBody className="p-0">
              <List aria-label={w.title}>
                {list.items.map((c) => {
                  const name = c.name ?? c.others[0]?.name ?? w.you;
                  return (
                    <ListRow key={c.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <Link href={`/conversations/${c.id}`} className={`row-link truncate text-base-content no-underline ${c.unread ? "font-bold" : "font-semibold"}`} aria-label={w.openConversation(name)}>
                          {name}
                        </Link>
                        <span className="truncate text-sm text-secondary">
                          {c.kind === "group" ? `${w.people(c.others.length + 1)} · ` : ""}
                          {c.lastAt ? w.lastAt(f.dayTime(c.lastAt, today)) : w.noMessageYet}
                        </span>
                      </span>
                      {c.unread > 0 && <Badge color="primary" size="sm">{w.unread(c.unread)}</Badge>}
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                    </ListRow>
                  );
                })}
              </List>
            </CardBody>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<MessagesSquare aria-hidden />} title={w.noneTitle} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
