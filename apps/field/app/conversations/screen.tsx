import Link from "next/link";
import { MessagesSquare, Plus } from "@tendline/ui/icons";
import { conversationRows, MessagesEmpty, MessagesFrame, OpenConversation } from "@tendline/ui/messages";
import { AppBar, PAGE } from "@/components/app-bar";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { leaveGroup, sendMessage, takeBack, takeOut } from "./actions";
import { getConversation, listConversations, messagePeople } from "./data";
import { List, Watch } from "./parts";
import { AddPeople, RenameGroup } from "./people-sheets";

/**
 * MSG-01 to MSG-03: the person's conversations, with one open beside the list from
 * 1024 px, and on its own screen with Back below that (canvas page "All apps: Team
 * messages", the same parts as the office app). Opening one reads it (audited,
 * MSG-02) and clears its unread count. The list never shows a message's words.
 * A notice about a message opens /conversations/[id].
 */
export async function ConversationsScreen({ chosenId, before, people: showPeople = false }: { chosenId?: string; before?: string; people?: boolean }) {
  const chosen = chosenId ? await getConversation(chosenId, before) : null;
  const [list, { people }, today, { t, f }] = await Promise.all([listConversations(), messagePeople(), readerToday(), getWords()]);
  const w = t.chat;
  const titles = Object.fromEntries(people.map((p) => [p.id, p.title]));
  const rows = conversationRows(list.items, titles, today, f, w);
  const current = new Set(chosen?.people.filter((p) => p.current).map((p) => p.id) ?? []);
  const outside = people.filter((p) => !current.has(p.id)).map((p) => ({ value: p.id, label: p.name }));
  return (
    <>
      <AppBar title={w.title} />
      <main data-fill-screen="" className={`${PAGE} flex min-h-0 flex-1 flex-col gap-page pb-28 lg:pb-0`}>
        <div className={`flex flex-wrap items-center justify-between gap-3 ${chosen ? "max-lg:hidden" : ""}`}>
          <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
          <Link href="/conversations/new" className="btn btn-primary max-sm:w-full">
            <Plus aria-hidden />
            {w.start}
          </Link>
        </div>
        <MessagesFrame
          chosen={!!chosen}
          list={!chosen && !rows.length ? null : <List rows={rows} chosenId={chosen?.id ?? null} words={{ conversations: w.conversations, find: w.find, noMatch: w.noMatch, clearSearch: w.clearSearch }} />}
        >
          {chosen ? (
            <OpenConversation
              c={chosen}
              before={before}
              showPeople={showPeople}
              titles={titles}
              today={today}
              f={f}
              w={w}
              base="/conversations"
              link={Link}
              actions={{ send: sendMessage, takeBack, leave: leaveGroup, takeOut }}
              peopleActions={
                <>
                  {outside.length > 0 && <AddPeople id={chosen.id} people={outside} {...(chosen.kind === "direct" ? { pair: chosen.others[0]?.name ?? "" } : {})} />}
                  {chosen.can.rename && <RenameGroup id={chosen.id} name={chosen.name ?? ""} />}
                </>
              }
              watch={<Watch id={chosen.id} />}
            />
          ) : rows.length ? (
            <MessagesEmpty icon={<MessagesSquare />} title={w.pickTitle} text={w.pickText} />
          ) : (
            <MessagesEmpty icon={<MessagesSquare />} title={w.noneTitle} text={w.noneText} />
          )}
        </MessagesFrame>
      </main>
    </>
  );
}
