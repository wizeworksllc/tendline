// Local development only: synthetic team messages (MSG-01 to MSG-03). A few one-to-one
// conversations and one group, some read and some waiting. No client is named in any of them.
import { eq, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { conversationMembers, conversations, messages, staff } from "../schema.ts";
import { random } from "./random.ts";

/** Who writes (0 the first person, 1 the second, 2 the third) and what, oldest first. */
const DIRECT: [number, string][][] = [
  [
    [0, "Are you still free to swap Thursday afternoon with me?"],
    [1, "Yes, that works. I'll take the 2 o'clock and you take my Friday morning."],
    [0, "Thank you. I'll tell the office."],
  ],
  [
    [1, "The printer by the front desk is out of toner again."],
    [0, "I ordered more this morning. It should come tomorrow."],
  ],
  [[0, "Can you call me when you're out of your visit? It's about the training on Saturday."]],
];

const GROUP: [number, string][] = [
  [0, "Reminder: team meeting moves to 9:30 on Monday."],
  [1, "Will it be in the big room or online?"],
  [0, "Big room. Coffee is on the office."],
  [2, "I'll be ten minutes late, I'm dropping my car off."],
];

export async function seedMessages(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: conversations.id }).from(conversations).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:messages`);
  const people = await tx.select({ id: staff.id, roles: staff.roles }).from(staff).where(eq(staff.active, true));
  const office = people.filter((p) => p.roles.includes("owner") || p.roles.includes("operations"));
  const field = people.filter((p) => p.roles.includes("consultant") || p.roles.includes("bcba"));
  if (!office.length || field.length < 3) return 0;
  const lead = r.pick(office);
  const others = field.map((p) => ({ p, k: r.next() })).sort((a, b) => a.k - b.k).slice(0, 3).map((x) => x.p);
  let count = 0;

  // Writes the messages an hour apart, the first startHoursAgo, and marks each person as having read
  // their first readUpTo[i] messages (all of them when not given); the rest are unread for them.
  const write = async (id: string, cast: string[], lines: [number, string][], startHoursAgo: number, readUpTo: number[]) => {
    for (const [n, [who, body]] of lines.entries()) {
      await tx.insert(messages).values({ conversationId: id, senderId: cast[who]!, body, sentAt: sql`now() - make_interval(mins => ${(startHoursAgo - n) * 60}::int)` });
      count++;
    }
    await tx
      .update(conversations)
      .set({ lastMessageAt: sql`now() - make_interval(mins => ${(startHoursAgo - lines.length + 1) * 60}::int)` })
      .where(eq(conversations.id, id));
    for (const [i, staffId] of cast.entries()) {
      const upTo = readUpTo[i] ?? lines.length;
      await tx
        .update(conversationMembers)
        .set({ lastReadAt: upTo >= lines.length ? sql`now()` : sql`now() - make_interval(mins => ${(startHoursAgo - upTo) * 60 + 30}::int)` })
        .where(sql`${conversationMembers.conversationId} = ${id} AND ${conversationMembers.staffId} = ${staffId}`);
    }
  };

  // Each field person has one conversation with the office lead. The last one is still unread for them.
  for (const [i, lines] of DIRECT.entries()) {
    const other = others[i]!;
    const cast = i === 1 ? [other.id, lead.id] : [lead.id, other.id];
    const [row] = await tx
      .insert(conversations)
      .values({ kind: "direct", directKey: [lead.id, other.id].sort().join(":"), createdBy: cast[0]!, createdAt: sql`now() - interval '3 days'` })
      .returning({ id: conversations.id });
    await tx.insert(conversationMembers).values(cast.map((staffId) => ({ conversationId: row!.id, staffId, joinedAt: sql`now() - interval '3 days'` })));
    await write(row!.id, cast, lines, 50 - i * 20, i === 2 ? [lines.length, 0] : []);
  }

  // Everyone else on staff is in the group too, so every login opens a filled Team messages page.
  // They have read the first two lines.
  const inGroup = new Set([lead.id, ...others.map((p) => p.id)]);
  const rest = people.filter((p) => !inGroup.has(p.id)).map((p) => p.id);
  const cast = [lead.id, ...others.map((p) => p.id), ...rest];
  const [group] = await tx
    .insert(conversations)
    .values({ kind: "group", name: "Monday team meeting", createdBy: lead.id, createdAt: sql`now() - interval '2 days'` })
    .returning({ id: conversations.id });
  await tx.insert(conversationMembers).values(cast.map((staffId) => ({ conversationId: group!.id, staffId, joinedAt: sql`now() - interval '2 days'` })));
  await write(group!.id, cast, GROUP, 6, [GROUP.length, GROUP.length, GROUP.length, 2, ...rest.map(() => 2)]);
  return count;
}
