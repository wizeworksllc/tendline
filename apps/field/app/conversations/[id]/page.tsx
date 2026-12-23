import Link from "next/link";
import { Card, CardBody, Chat, ChatBubble, ChatFooter, ChatHeader, EmptyState } from "@wizeworks/silicaui-react";
import { MessagesSquare } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getConversation } from "../data";
import { Composer, LeaveGroup, NewMessagesWatch, TakeBack } from "./parts";

export async function generateMetadata() {
  return { title: (await getWords()).t.chat.title };
}

/**
 * MSG-01 to MSG-03: one conversation, oldest message at the top, the box to write in above the dock.
 * Opening it reads it (audited, MSG-02) and clears its unread count. A notice about a message opens here.
 * D-131: a conversation is a chat, not a record: the name stays in the bar, with the breadcrumb from 1024 px.
 */
export default async function ConversationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string }> }) {
  const [{ id }, { before }] = await Promise.all([params, searchParams]);
  const [c, today, { t, f }] = await Promise.all([getConversation(id, before), readerToday(), getWords()]);
  const w = t.chat;
  if (!c) {
    return (
      <>
        <AppBar start={<BackLink href="/conversations" label={w.back} className="lg:hidden" />} crumb={<PageCrumbs items={[{ label: w.title, href: "/conversations" }, { label: w.pickTitle }]} />} title={w.title} />
        <main className={`${PAGE} flex flex-col gap-4 md:max-w-3xl`}>
          <Card>
            <CardBody>
              <EmptyState icon={<MessagesSquare aria-hidden />} title={w.pickTitle} description={w.noneText} />
            </CardBody>
          </Card>
        </main>
      </>
    );
  }
  const title = c.name ?? c.others[0]?.name ?? w.you;
  const current = c.people.filter((p) => p.current);
  return (
    <>
      <AppBar start={<BackLink href="/conversations" label={w.back} className="lg:hidden" />} crumb={<PageCrumbs items={[{ label: w.title, href: "/conversations" }, { label: title }]} />} title={<span className="truncate">{title}</span>} />
      <main className={`${PAGE} flex flex-1 flex-col gap-4 md:max-w-3xl md:gap-5`}>
        {c.kind === "group" && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-secondary">{current.length > 1 ? current.map((p) => p.name).join(", ") : w.justYou}</p>
            <LeaveGroup id={c.id} />
          </div>
        )}
        <p className="text-xs text-secondary">{w.privacy}</p>
        {c.more && c.messages[0] && (
          <Link href={`/conversations/${c.id}?before=${c.messages[0].id}`} className="btn btn-sm self-center">{w.older}</Link>
        )}
        {c.messages.length ? (
          <ol className="flex flex-col gap-1" aria-label={w.title}>
            {c.messages.map((m) => (
              <li key={m.id}>
                <Chat side={m.mine ? "end" : "start"}>
                  <ChatHeader>
                    {m.mine ? w.you : m.sender.name} <time className="text-secondary">{f.dayTime(m.sentAt, today)}</time>
                  </ChatHeader>
                  <ChatBubble color={m.mine ? "primary" : undefined} className="whitespace-pre-line">{m.body}</ChatBubble>
                  {m.can.remove && (
                    <ChatFooter>
                      <TakeBack id={c.id} messageId={m.id} />
                    </ChatFooter>
                  )}
                </Chat>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-secondary">{w.noMessages}</p>
        )}
        {!before && <NewMessagesWatch id={c.id} />}
        <Composer id={c.id} />
      </main>
    </>
  );
}
