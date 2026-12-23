import { MESSAGE_TAKE_BACK_MINUTES, STAFF_MESSAGE_MAX, type Conversation } from "@tendline/contracts";
import type { FieldFormat } from "@tendline/i18n";
import { Users } from "../../icons.ts";
import { Composer, LeaveGroupButton, ScrollToEnd, TakeBackButton, TakeOutButton } from "./messages-client.tsx";
import { BackIcon, CloseIcon, MessageThread, PeoplePanel, ThreadHeader, ThreadPane } from "./messages.tsx";
import { conversationName, threadItems, type ChatWords } from "./view.ts";

type LinkLike = React.ComponentType<{ href: string; className?: string; "aria-label"?: string; scroll?: boolean; children: React.ReactNode }>;

/** The app's server actions, each saying why it refused (null once done). */
export interface ConversationActions {
  send: (id: string, body: string) => Promise<string | null>;
  takeBack: (id: string, messageId: string) => Promise<string | null>;
  leave: (id: string) => Promise<string | null>;
  /** Take someone else out of a group. */
  takeOut: (id: string, staffId: string) => Promise<string | null>;
}

/**
 * MSG-01 to MSG-03: the open conversation, the same in the office and consultant
 * apps. Its header (Back below 1024 px; People), the messages by day, the box to
 * write in, and with ?people=1 who is in it: in a group, Take out on each other
 * person and Leave. `titles` is each colleague's role by id. `peopleActions` is
 * the app's Add people (on a one-to-one it starts a new group, D-136) and a
 * group's Rename; `watch` its check for new messages.
 */
export function OpenConversation({ c, before, showPeople, titles, today, f, w, base, link: Link, actions, peopleActions, watch }: {
  c: Conversation;
  before?: string | undefined;
  showPeople: boolean;
  titles: Record<string, string>;
  today: string;
  f: FieldFormat;
  w: ChatWords;
  /** The list's address, "/conversations". */
  base: string;
  link: LinkLike;
  actions: ConversationActions;
  peopleActions?: React.ReactNode;
  watch: React.ReactNode;
}) {
  const group = c.kind === "group";
  const name = conversationName(c, w);
  const here = `${base}/${c.id}`;
  const others = new Set(c.others.map((p) => p.id));
  const many = c.people.filter((p) => p.current).length > 1;
  const sub = group ? (many ? [w.you, ...c.others.map((p) => p.name)].join(", ") : w.justYou) : (titles[c.others[0]?.id ?? ""] ?? "");
  const take = {
    button: w.takeBack,
    title: w.takeBackTitle,
    result: w.takeBack,
    detail: w.takeBackText(MESSAGE_TAKE_BACK_MINUTES),
    confirm: w.takeBack,
    pending: w.takeBack,
    keep: w.takeBackKeep,
  };

  const header = (
    <ThreadHeader
      names={group ? c.others.map((p) => p.name) : [name]}
      group={group}
      title={name}
      sub={sub}
      back={
        <Link href={base} scroll={false} aria-label={w.back} className="btn btn-ghost btn-square">
          <BackIcon />
        </Link>
      }
      actions={
        <Link href={showPeople ? here : `${here}?people=1`} scroll={false} className={`btn btn-sm ${showPeople ? "btn-primary btn-soft" : ""}`}>
          <Users aria-hidden />
          <span className="max-sm:sr-only">{w.members}</span>
        </Link>
      }
    />
  );

  const takeOut = (p: { id: string; name: string }) => (
    <TakeOutButton
      label={w.takeOutLabel(p.name)}
      words={{ button: w.takeOut, title: w.takeOutTitle(p.name), result: w.takeOut, detail: w.takeOutText, confirm: w.takeOut, pending: w.takingOut, keep: w.takeBackKeep }}
      run={actions.takeOut.bind(null, c.id, p.id)}
    />
  );
  // A one-to-one lists its two people; anyone who left a group shows as Left.
  const listed = group ? c.people : c.people.filter((p) => p.current || others.has(p.id));
  const aside = showPeople ? (
      <PeoplePanel
        title={w.members}
        people={listed.map((p) => ({
          id: p.id,
          name: p.current && !others.has(p.id) ? `${p.name} ${w.youMark}` : p.name,
          role: p.current ? (titles[p.id] ?? "") : w.left,
          ...(c.can.removePeople && p.current && others.has(p.id) ? { action: takeOut(p) } : {}),
        }))}
        close={
          <Link href={here} scroll={false} aria-label={w.close} className="btn btn-ghost btn-square btn-sm">
            <CloseIcon />
          </Link>
        }
        actions={peopleActions}
        {...(c.can.leave
          ? {
              leave: <LeaveGroupButton words={{ button: w.leave, title: w.leaveTitle, result: w.leave, detail: w.leaveText, confirm: w.leave, pending: w.leaving, keep: w.takeBackKeep }} run={actions.leave.bind(null, c.id)} />,
              leaveText: w.leaveText,
            }
          : {})}
      />
    ) : undefined;

  return (
    <ThreadPane
      header={header}
      aside={aside}
      composer={
        <Composer
          send={actions.send.bind(null, c.id)}
          label={w.message}
          placeholder={w.writeTo(name)}
          sendLabel={w.send}
          sendingLabel={w.sending}
          hint={w.sendHint}
          max={STAFF_MESSAGE_MAX.body}
        />
      }
    >
      <MessageThread
        items={threadItems(c.messages, today, f)}
        group={group}
        label={w.title}
        privacy={w.privacy}
        empty={w.noMessages}
        before={
          c.more &&
          c.messages[0] && (
            <Link href={`${here}?before=${c.messages[0].id}`} scroll={false} className="btn btn-sm self-center">
              {w.older}
            </Link>
          )
        }
        footer={(id) => <TakeBackButton words={take} run={actions.takeBack.bind(null, c.id, id)} />}
      />
      <ScrollToEnd count={c.messages.length} off={!!before} />
      {!before && watch}
    </ThreadPane>
  );
}
