import Link from "next/link";
import { MessagesSquare } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { conversationRows, MessagesEmpty, MessagesFrame, OpenConversation } from "@tendline/ui/messages";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { leaveGroup, sendMessage, takeBack, takeOut } from "./actions";
import { getConversation, listConversations, messagePeople } from "./data";
import { AddDialog, RenameDialog, StartDialog } from "./dialogs";
import { List, Watch } from "./parts";

/**
 * MSG-01 to MSG-03: the person's conversations, with one open beside the list
 * (canvas page "All apps: Team messages"). /conversations and /conversations/[id]
 * share it. Nothing opens until the person chooses: opening reads the messages,
 * which is audited (MSG-02). The list shows no message's words, only who, when
 * and how many unread. ?people=1 shows who is in it, with Add people (on a
 * one-to-one, a new group: D-136), Rename, Take out and Leave.
 */
export async function ConversationsScreen({ chosenId, before, people: showPeople = false }: { chosenId?: string; before?: string; people?: boolean }) {
  // The open conversation first: opening it clears its unread count, which the list then shows.
  const chosen = chosenId ? await getConversation(chosenId, before) : null;
  const [list, { people }, today, { t, f }] = await Promise.all([listConversations(), messagePeople(), readerToday(), getWords()]);
  const w = t.chat;
  const everyone = Object.fromEntries(people.map((p) => [p.id, p.name]));
  const titles = Object.fromEntries(people.map((p) => [p.id, p.title]));
  const rows = conversationRows(list.items, titles, today, f, w);
  const current = chosen?.people.filter((p) => p.current) ?? [];
  const outside = Object.fromEntries(Object.entries(everyone).filter(([id]) => !current.some((p) => p.id === id)));

  return (
    <div data-fill-screen="" className="flex flex-col gap-page lg:h-full">
      <div className={chosen ? "max-lg:hidden" : undefined}>
        <PageHeader title={w.title} description={w.lede} actions={<StartDialog people={everyone} />} />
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
                {Object.keys(outside).length > 0 && <AddDialog id={chosen.id} people={outside} {...(chosen.kind === "direct" ? { pair: chosen.others[0]?.name ?? "" } : {})} />}
                {chosen.can.rename && <RenameDialog id={chosen.id} name={chosen.name ?? ""} />}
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
    </div>
  );
}
