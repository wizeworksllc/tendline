import Link from "next/link";
import { Badge, Card, CardBody, Chat, ChatBubble, ChatFooter, ChatHeader, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { MessagesSquare } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ListAndPanel, SidePanel, SidePanelHeader } from "@/components/list-and-panel";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getConversation, listConversations, messagePeople } from "./data";
import { AddDialog, RenameDialog, StartDialog } from "./dialogs";
import { Composer, LeaveGroup, NewMessagesWatch, TakeBack } from "./parts";

/**
 * MSG-01 to MSG-03: the person's conversations, with one open beside the list. /conversations and
 * /conversations/[id] share it. Nothing opens until the person chooses: opening reads the messages,
 * which is audited (MSG-02). The list shows no message's words, only who, when and how many unread.
 */
export async function ConversationsScreen({ chosenId, before }: { chosenId?: string; before?: string }) {
  // The open conversation first: opening it clears its unread count, which the list then shows.
  const chosen = chosenId ? await getConversation(chosenId, before) : null;
  const [list, { people }, today, { t, f }] = await Promise.all([listConversations(), messagePeople(), readerToday(), getWords()]);
  const w = t.chat;
  const everyone = Object.fromEntries(people.map((p) => [p.id, p.name]));
  const open = !!chosen;
  const nameOf = (c: { name: string | null; others: { name: string }[] }) => c.name ?? c.others[0]?.name ?? w.you;

  const listPart = list.items.length ? (
    <Card className="overflow-hidden">
      <CardBody className="p-0">
        <List aria-label={w.title}>
          {list.items.map((c) => {
            const name = nameOf(c);
            const current = c.id === chosen?.id;
            return (
              <ListRow key={c.id} className={`row-link-host min-h-14 items-center gap-3 px-4 py-2.5 ${current ? "bg-base-200" : ""}`}>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link
                    href={`/conversations/${c.id}`}
                    scroll={false}
                    aria-current={current ? "page" : undefined}
                    className={`row-link truncate text-base-content no-underline ${c.unread ? "font-bold" : "font-semibold"}`}
                    aria-label={w.openConversation(name)}
                  >
                    {name}
                  </Link>
                  <span className="truncate text-sm text-secondary">
                    {c.kind === "group" ? `${w.people(c.others.length + 1)} · ` : ""}
                    {c.lastAt ? w.lastAt(f.label(f.dayTime(c.lastAt, today))) : w.noMessageYet}
                  </span>
                </span>
                {c.unread > 0 && <Badge color="primary" size="sm">{w.unread(c.unread)}</Badge>}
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
  );

  const current = chosen?.people.filter((p) => p.current) ?? [];
  const outside = Object.fromEntries(Object.entries(everyone).filter(([id]) => !current.some((p) => p.id === id)));
  const panel = chosen ? (
    <SidePanel back="/conversations" backLabel={w.back} footer={<Composer id={chosen.id} />}>
      <SidePanelHeader id="conversation-title" title={nameOf(chosen)}>
        {chosen.kind === "group" && (
          <span className="text-sm text-secondary">{current.length > 1 ? current.map((p) => p.name).join(", ") : w.justYou}</span>
        )}
      </SidePanelHeader>
      {chosen.kind === "group" && (
        <div className="flex flex-wrap gap-2">
          <RenameDialog id={chosen.id} name={chosen.name ?? ""} />
          {Object.keys(outside).length > 0 && <AddDialog id={chosen.id} people={outside} />}
          <LeaveGroup id={chosen.id} />
        </div>
      )}
      <p className="text-xs text-secondary">{w.privacy}</p>
      {chosen.more && chosen.messages[0] && (
        <Link href={`/conversations/${chosen.id}?before=${chosen.messages[0].id}`} scroll={false} className="btn btn-sm self-center">{w.older}</Link>
      )}
      {chosen.messages.length ? (
        <ol className="flex flex-col gap-1" aria-label={w.title}>
          {chosen.messages.map((m) => (
            <li key={m.id}>
              <Chat side={m.mine ? "end" : "start"}>
                <ChatHeader>
                  {m.mine ? w.you : m.sender.name} <time className="text-secondary">{f.label(f.dayTime(m.sentAt, today))}</time>
                </ChatHeader>
                <ChatBubble color={m.mine ? "primary" : undefined} className="whitespace-pre-line">{m.body}</ChatBubble>
                {m.can.remove && (
                  <ChatFooter>
                    <TakeBack id={chosen.id} messageId={m.id} />
                  </ChatFooter>
                )}
              </Chat>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-secondary">{w.noMessages}</p>
      )}
      {!before && <NewMessagesWatch id={chosen.id} />}
    </SidePanel>
  ) : (
    <Card className="xl:h-full">
      <CardBody>
        <EmptyState size="sm" icon={<MessagesSquare aria-hidden />} title={w.pickTitle} description={w.pickText} />
      </CardBody>
    </Card>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={w.title}
        description={<span className={open ? "max-xl:hidden" : undefined}>{w.lede}</span>}
        actions={<span className={open ? "max-xl:hidden" : undefined}><StartDialog people={everyone} /></span>}
      />
      <ListAndPanel chosen={open} labelledBy="conversation-title" list={listPart} panel={panel} />
    </div>
  );
}
