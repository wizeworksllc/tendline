// Staff messages (MSG-01 to MSG-04, D-75): conversations between staff, one to
// one or in a named group. Messages may name a client, so they are client data:
// read only by the people in the conversation, audited when opened, and never
// quoted in a notice or email.
import type { LocalTime } from "./index.ts";

/** One to one, or a named group. */
export const CONVERSATION_KINDS = ["direct", "group"] as const;
export type ConversationKind = (typeof CONVERSATION_KINDS)[number];

export const STAFF_MESSAGE_MAX = { body: 4000, groupName: 80, members: 50 } as const;
/** MSG-03: a sender takes a message back within this many minutes; after that it stays. */
export const MESSAGE_TAKE_BACK_MINUTES = 5;
/** Messages shown at a time; older ones load on request. */
export const MESSAGE_PAGE_SIZE = 50;

export interface ConversationPerson {
  id: string;
  name: string;
  /** False once they left the group or were made inactive (MSG-04). */
  current: boolean;
}

/** A conversation in the reader's list. Never a message's words: opening it is what reads them. */
export interface ConversationSummary {
  id: string;
  kind: ConversationKind;
  /** A group's name; for one to one, null and `others` names the other person. */
  name: string | null;
  /** Everyone in it now but the reader. */
  others: ConversationPerson[];
  /** When the last message came; null before any. */
  lastAt: LocalTime | null;
  /** Messages from others since the reader last opened it. */
  unread: number;
}

export interface ConversationList {
  items: ConversationSummary[];
  /** Unread messages across every conversation, for the sidebar and dock. */
  unread: number;
}

export interface Message {
  id: string;
  /** Who wrote it; still shown after they leave. */
  sender: { id: string; name: string };
  body: string;
  sentAt: LocalTime;
  mine: boolean;
  /** The sender, within MESSAGE_TAKE_BACK_MINUTES of sending. */
  can: { remove: boolean };
}

/** GET /api/v1/conversations/{id}: the conversation and its newest messages, oldest first. */
export interface Conversation extends ConversationSummary {
  /** Everyone who has been in it, the reader included, current first. */
  people: ConversationPerson[];
  messages: Message[];
  /** There are older messages: ask again with ?before=<the first message's id>. */
  more: boolean;
  /**
   * A group: every member may rename it, add people, take others out and leave. One to one
   * (D-136): only add, which starts a new group of both people and the ones added.
   */
  can: { rename: boolean; add: boolean; leave: boolean; removePeople: boolean };
}

/**
 * POST /api/v1/conversations/{id}/people. A group: 204. One to one: `name` is needed, and the
 * answer is 201 with the new group's `id`.
 */
export interface AddPeopleInput {
  staffIds: string[];
  name?: string;
}

/** POST /api/v1/conversations: one other person and no name opens (or reopens) one to one; more, or a name, makes a group. */
export interface ConversationInput {
  staffIds: string[];
  name?: string;
}

/** POST /api/v1/conversations/{id}/messages */
export interface MessageInput {
  body: string;
}

/** GET /api/v1/conversations/people: who the reader can write to. */
export interface MessagePeople {
  people: { id: string; name: string; title: string }[];
}
