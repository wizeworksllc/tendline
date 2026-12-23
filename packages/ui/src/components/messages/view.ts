// Team messages (MSG-01 to MSG-04): what the list and the open conversation
// show, worked out once on the server so the office and consultant apps say
// the same thing. Pure: no words of a message ever reach the list (MSG-02).
import type { ConversationSummary, LocalTime, Message } from "@tendline/contracts";
import type { FieldFormat, FieldWords } from "@tendline/i18n";

export type ChatWords = FieldWords["chat"];

/** One row of the conversation list. */
export interface ConversationRow {
  id: string;
  name: string;
  /** A person's role, a group's size, or that nothing was written yet. */
  sub: string;
  /** When the last message came, short: "2:14 PM", "Mon", "Dec 17". */
  when: string | null;
  unread: number;
  /** What the row's link says to a screen reader: who, and how many unread. */
  label: string;
  group: boolean;
  /** Names for the picture: one for a person, the first two others for a group. */
  avatars: string[];
  /** What the find box matches: the name, and everyone in a group. */
  search: string;
}

const dayNumber = (isoDay: string) => Math.round(Date.parse(`${isoDay}T00:00:00Z`) / 86_400_000);
const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number) as [number, number];
  return h * 60 + m;
};

/** "2:14 PM" today, the weekday within the week, "Dec 17" this year, else the whole date. */
export function shortWhen(t: LocalTime, today: string, f: FieldFormat): string {
  const ago = dayNumber(today) - dayNumber(t.day);
  if (ago <= 0) return f.clock(t.time);
  if (ago < 7) return f.weekday(t.day);
  if (t.day.slice(0, 4) === today.slice(0, 4)) return f.monthDay(t.day);
  return f.date(t.day);
}

/** The name a conversation goes by: a group's name, else the other person. */
export const conversationName = (c: Pick<ConversationSummary, "name" | "others">, w: ChatWords) => c.name ?? c.others[0]?.name ?? w.you;

/** The list, newest first as the API sends it. `titles` is each colleague's role, by id. */
export function conversationRows(items: ConversationSummary[], titles: Record<string, string>, today: string, f: FieldFormat, w: ChatWords): ConversationRow[] {
  return items.map((c) => {
    const group = c.kind === "group";
    const other = c.others[0];
    const role = !group && other ? titles[other.id] : undefined;
    return {
      id: c.id,
      name: conversationName(c, w),
      sub: c.lastAt === null ? w.noMessageYet : group ? w.people(c.others.length + 1) : (role ?? ""),
      when: c.lastAt ? shortWhen(c.lastAt, today, f) : null,
      unread: c.unread,
      label: c.unread ? `${w.openConversation(conversationName(c, w))}, ${w.unread(c.unread)}` : w.openConversation(conversationName(c, w)),
      group,
      avatars: c.others.length ? c.others.slice(0, group ? 2 : 1).map((p) => p.name) : [conversationName(c, w)],
      search: [c.name ?? "", ...c.others.map((p) => p.name)].join(" ").toLocaleLowerCase(),
    };
  });
}

/** A line between days, or one message with where it sits in its sender's run. */
export type ThreadItem =
  | { kind: "day"; key: string; label: string }
  | {
      kind: "message";
      key: string;
      id: string;
      mine: boolean;
      sender: string;
      body: string;
      time: string;
      /** Starts a run: the name and time show above it. */
      first: boolean;
      /** Ends a run: the sender's picture shows beside it. */
      last: boolean;
      canRemove: boolean;
    };

/** A new run starts with another sender, another day, or after this many quiet minutes. */
const RUN_GAP_MINUTES = 10;

/** Messages oldest first, with a line at each new day and runs of one sender kept together. */
export function threadItems(messages: Message[], today: string, f: FieldFormat): ThreadItem[] {
  const out: ThreadItem[] = [];
  messages.forEach((m, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    if (!prev || prev.sentAt.day !== m.sentAt.day) out.push({ kind: "day", key: `day-${m.sentAt.day}`, label: f.label(f.day(m.sentAt.day, today)) });
    const joins = (a: Message | undefined, b: Message | undefined) =>
      !!a && !!b && a.sender.id === b.sender.id && a.sentAt.day === b.sentAt.day && minutes(b.sentAt.time) - minutes(a.sentAt.time) <= RUN_GAP_MINUTES;
    out.push({
      kind: "message",
      key: m.id,
      id: m.id,
      mine: m.mine,
      sender: m.sender.name,
      body: m.body,
      time: f.clock(m.sentAt.time),
      first: !joins(prev, m),
      last: !joins(m, next),
      canRemove: m.can.remove,
    });
  });
  return out;
}
