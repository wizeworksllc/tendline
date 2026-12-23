import { Avatar, Card, Chat, ChatBubble, ChatFooter, ChatHeader, ChatImage, Divider, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronLeft, Lock, X } from "../../icons.ts";
import { initials } from "../../initials.ts";
import type { ThreadItem } from "./view.ts";

// Team messages (MSG-01 to MSG-04), one look for the office and consultant
// apps (canvas page "All apps: Team messages"). From 1024 px the page fills the
// window: the conversations at the left, the open one filling the rest, the box
// to write in at its foot. Below that, the list, then the conversation on its own
// screen with Back. These parts hold no app's links or actions: each app passes
// its own.

/** A person's initials, or the first two others of a group, overlapping. */
export function ConversationAvatar({ names, group }: { names: string[]; group: boolean }) {
  if (!group || names.length < 2) {
    return (
      <Avatar color="primary" aria-hidden className="shrink-0">
        {initials(null, names[0] ?? "")}
      </Avatar>
    );
  }
  // Two small faces, one up and to the left, one down and to the right, in a 40 px square like a person's.
  const [one, two] = names;
  return (
    <span aria-hidden className="relative size-10 shrink-0">
      <Avatar color="primary" size="xs" className="absolute start-0 top-0">
        {initials(null, one ?? "")}
      </Avatar>
      {two && (
        <Avatar color="primary" size="xs" className="absolute end-0 bottom-0 ring-2 ring-base-100">
          {initials(null, two)}
        </Avatar>
      )}
    </span>
  );
}

/**
 * The page under its header. Two cards side by side from 1024 px, a page gap apart:
 * the list, and the open conversation with a group's people inside its card (D-142).
 * `chosen` says which one shows below 1024 px.
 */
export function MessagesFrame({ chosen, list, children }: { chosen: boolean; list: React.ReactNode | null; children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 gap-page">
      {list !== null && <Card className={`min-h-0 w-full min-w-0 overflow-clip lg:w-[21rem] lg:shrink-0 ${chosen ? "max-lg:hidden" : ""}`}>{list}</Card>}
      <Card className={`relative min-h-0 min-w-0 flex-1 flex-row overflow-clip ${chosen || list === null ? "" : "max-lg:hidden"}`}>{children}</Card>
    </div>
  );
}

/** Nothing open yet (from 1024 px), or no conversation at all. */
export function MessagesEmpty({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
      <span aria-hidden className="text-primary [&>svg]:size-8">{icon}</span>
      <Heading level={2} size={5}>{title}</Heading>
      <p className="max-w-[40ch] text-secondary">{text}</p>
      {action}
    </div>
  );
}

/**
 * The open conversation: its header, the messages (they scroll from 1024 px; the
 * page scrolls below that), and the box to write in, which stays in view above the
 * phone dock.
 */
export function ThreadPane({ header, composer, aside, children }: { header: React.ReactNode; composer: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <section aria-labelledby="conversation-title" className="flex min-w-0 flex-1 flex-col">
        {header}
        <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto" data-thread-scroll="">
          {children}
        </div>
        <div className="sticky bottom-[var(--dock-h,4rem)] z-10 border-t border-base-300 bg-base-100 lg:static">{composer}</div>
      </section>
      {aside}
    </>
  );
}

/** The conversation's name, who is in it, Back below 1024 px, and its actions. */
export function ThreadHeader({ names, group, title, sub, back, actions }: {
  names: string[];
  group: boolean;
  title: string;
  sub: string;
  back: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="sticky top-14 z-10 flex items-center gap-3 border-b border-base-300 bg-base-100 px-3 py-2.5 lg:static lg:px-5 lg:py-3.5">
      <span className="lg:hidden">{back}</span>
      <ConversationAvatar names={names} group={group} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Heading level={2} size={5} id="conversation-title" className="truncate">
          {title}
        </Heading>
        {sub && <p className="truncate text-sm text-secondary">{sub}</p>}
      </div>
      {actions}
    </header>
  );
}

/** The back arrow's look; each app wraps it in its own link. */
export const BackIcon = () => <ChevronLeft aria-hidden className="size-5" />;
export const CloseIcon = () => <X aria-hidden className="size-5" />;

/**
 * The messages, oldest at the top. A line names each day; one sender's run shares
 * one name line, and in a group their initials sit beside its last message. Mine are
 * in the primary colour on the right. `footer` adds Take back under one of mine.
 */
export function MessageThread({ items, group, label, privacy, empty, before, footer }: {
  items: ThreadItem[];
  group: boolean;
  label: string;
  privacy: string;
  empty: string;
  before?: React.ReactNode;
  footer: (id: string) => React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col justify-end gap-3 px-3 py-4 lg:px-6">
      <p className="flex items-center justify-center gap-1.5 text-center text-sm text-secondary">
        <Lock aria-hidden className="size-3.5 shrink-0" />
        {privacy}
      </p>
      {before}
      {items.length === 0 && <p className="text-center text-secondary">{empty}</p>}
      <ol aria-label={label} className="flex flex-col">
        {items.map((m) => {
          if (m.kind === "day") {
            return (
              <li key={m.key} className="py-1 text-sm font-semibold text-secondary">
                <Divider>{m.label}</Divider>
              </li>
            );
          }
          const picture = group && !m.mine;
          return (
            <li key={m.key} className={m.first ? "mt-3 first:mt-0" : "mt-0.5"}>
              <Chat side={m.mine ? "end" : "start"}>
                {picture && (
                  <ChatImage>
                    <Avatar color="primary" size="sm" aria-hidden className={m.last ? undefined : "invisible"}>
                      {initials(null, m.sender)}
                    </Avatar>
                  </ChatImage>
                )}
                {m.first && (
                  <ChatHeader className="text-sm">
                    {!m.mine && <span className="font-semibold">{m.sender}</span>} <time className="text-secondary">{m.time}</time>
                  </ChatHeader>
                )}
                <ChatBubble {...(m.mine ? { color: "primary" as const } : {})} className="text-start whitespace-pre-line break-words">
                  {m.body}
                </ChatBubble>
                {m.canRemove && <ChatFooter>{footer(m.id)}</ChatFooter>}
              </Chat>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** One person in a group: the reader marked, and anyone who left. */
export interface PersonLine {
  id: string;
  name: string;
  role: string;
  /** Take out, for someone else still in a group. */
  action?: React.ReactNode;
}

/**
 * A group's people, beside the conversation from 90rem, over it below that. Who is
 * in it, then what can be done (Add people, Rename), then Leave with what it changes.
 */
export function PeoplePanel({ title, people, close, actions, leave, leaveText }: {
  title: string;
  people: PersonLine[];
  close: React.ReactNode;
  actions?: React.ReactNode;
  /** A group's Leave; a one-to-one has none. */
  leave?: React.ReactNode;
  leaveText?: string;
}) {
  return (
    <aside aria-labelledby="people-title" className="absolute inset-y-0 end-0 z-20 flex w-full flex-col border-s border-base-300 bg-base-100 sm:w-80 min-[90rem]:static min-[90rem]:z-auto min-[90rem]:w-76 min-[90rem]:shrink-0">
      <div className="flex items-center gap-2 px-5 pt-4 pb-2">
        <Heading level={3} size={6} id="people-title" className="flex-1">
          {title}
        </Heading>
        {close}
      </div>
      <List aria-labelledby="people-title" className="min-h-0 flex-1 overflow-y-auto px-2">
        {people.map((p) => (
          <ListRow key={p.id} className="items-center gap-3 px-3 py-2">
            <Avatar color="primary" size="sm" aria-hidden className="shrink-0">
              {initials(null, p.name)}
            </Avatar>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-semibold">{p.name}</span>
              {p.role && <span className="truncate text-sm text-secondary">{p.role}</span>}
            </span>
            {p.action}
          </ListRow>
        ))}
      </List>
      {actions && <div className="flex flex-col items-start gap-2 border-t border-base-300 px-5 py-4">{actions}</div>}
      {leave && (
        <div className="flex flex-col items-start gap-2 border-t border-base-300 px-5 py-4">
          {leave}
          {leaveText && <p className="text-sm text-secondary">{leaveText}</p>}
        </div>
      )}
    </aside>
  );
}
