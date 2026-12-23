// Team messages (MSG-01 to MSG-04). Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { conversationMembers, conversations, importTenants, messages, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { Conversation, ConversationList, MessagePeople, NotificationList, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, who?: string) =>
  call(path, { method, headers: who ? { "x-tendline-dev-staff": who } : {}, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, who: string) => (await call(path, { headers: { "x-tendline-dev-staff": who } })).json() as Promise<T>;
const status = async (path: string, who: string) => (await call(path, { headers: { "x-tendline-dev-staff": who } })).status;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const start = async (who: string, staffIds: string[], name?: string) => {
  const res = await send("/conversations", "POST", { staffIds, ...(name ? { name } : {}) }, who);
  expect([200, 201]).toContain(res.status);
  return ((await res.json()) as { id: string }).id;
};
const write = async (id: string, who: string, body: string) => {
  const res = await send(`/conversations/${id}/messages`, "POST", { body }, who);
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
};

let tenantId: string;
// Tenant rows sit behind row-level security even for the owner role: name the tenant first.
const inDemo = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) =>
  t.owner.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
    return tx.execute<T>(q);
  });
let owner: string;
let ops: string;
let ana: string;
let ben: string;
let cara: string;

const person = async (name: string, roles: string[]) =>
  ((await (await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: "Staff", region: "North" })).json()) as StaffDetail).id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await t.owner.db.execute<{ id: string }>(sql`select id from platform.tenants where slug = 'demo'`))[0]!.id;
  owner = await person("Odile Owner", ["owner"]);
  ops = await person("Omar Ops", ["operations"]);
  ana = await person("Ana Field", ["consultant"]);
  ben = await person("Ben Field", ["consultant"]);
  cara = await person("Cara Lead", ["bcba"]);
});
afterAll(async () => {
  await t?.drop();
});

describe("team messages (MSG-01 to MSG-04)", () => {
  it("MSG-01 a one-to-one conversation is made once; writing again opens the same one", async () => {
    const people = await get<MessagePeople>("/conversations/people", ana);
    expect(people.people.map((p) => p.id)).toEqual(expect.arrayContaining([ben, cara, owner]));
    expect(people.people.map((p) => p.id)).not.toContain(ana);

    const res = await send("/conversations", "POST", { staffIds: [ben] }, ana);
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const again = await send("/conversations", "POST", { staffIds: [ana] }, ben);
    expect(again.status).toBe(200);
    expect(((await again.json()) as { id: string }).id).toBe(id);

    await write(id, ana, "Can we swap Thursday?");
    const c = await get<Conversation>(`/conversations/${id}`, ben);
    expect(c).toMatchObject({ kind: "direct", name: null, others: [{ id: ana, name: "Ana Field" }], can: { rename: false, add: true, leave: false, removePeople: false } });
    expect(c.messages).toMatchObject([{ body: "Can we swap Thursday?", mine: false, sender: { id: ana }, can: { remove: false } }]);
    expect(await message(await send(`/conversations/${id}`, "PATCH", { name: "Swaps" }, ana))).toContain("Add people to start a group");
  });

  it("MSG-02 only the people in it read it, the notice names nobody and quotes nothing, and opening it is audited", async () => {
    const id = await start(cara, [ana], "Weekend cover");
    await write(id, cara, "Who can take the Saturday visit in Riverside?");

    // Not a member: no such conversation, nothing in the list, even for Owner.
    for (const who of [ben, owner, ops]) {
      expect(await status(`/conversations/${id}`, who)).toBe(404);
      expect((await get<ConversationList>("/conversations", who)).items.map((x) => x.id)).not.toContain(id);
      expect((await send(`/conversations/${id}/messages`, "POST", { body: "hello" }, who)).status).toBe(404);
    }

    const notices = (await get<NotificationList>("/me/notifications", ana)).items.filter((n) => n.kind === "message_received" && n.href === `/conversations/${id}`);
    expect(notices).toHaveLength(1);
    expect(notices[0]!.subject).toBeNull();
    expect(JSON.stringify(notices[0])).not.toContain("Saturday");
    expect(JSON.stringify(notices[0])).not.toContain("Cara");
    expect(JSON.stringify(notices[0])).not.toContain("Weekend");
    // A second message before she reads is the same notice.
    await write(id, cara, "It is the 9 o'clock.");
    expect((await get<NotificationList>("/me/notifications", ana)).items.filter((n) => n.kind === "message_received" && n.href === `/conversations/${id}`)).toHaveLength(1);
    expect((await get<NotificationList>("/me/notifications", cara)).items.filter((n) => n.kind === "message_received")).toEqual([]);

    await get<Conversation>(`/conversations/${id}`, ana);
    const [seen] = await inDemo<{ n: number }>(
      sql`select count(*)::int as n from app.audit_events where entity = 'conversation' and entity_id = ${id}::uuid and action = 'view' and actor_id = ${ana}::uuid`,
    );
    expect(seen!.n).toBe(1);
    const [written] = await inDemo<{ detail: string }>(sql`select detail::text as detail from app.audit_events where entity = 'message' and action = 'create' order by at desc limit 1`);
    expect(written!.detail).not.toContain("9 o'clock");
  });

  it("MSG-03 unread counts clear on opening, and a sender takes a message back within 5 minutes only", async () => {
    const id = await start(owner, [ben]);
    const first = await write(id, owner, "Your badge is ready at the front desk.");
    const second = await write(id, owner, "It is in the top drawer.");
    expect((await get<{ unread: number }>("/conversations/unread", ben)).unread).toBe(2);
    expect((await get<ConversationList>("/conversations", ben)).items.find((x) => x.id === id)!.unread).toBe(2);
    expect((await get<{ unread: number }>("/conversations/unread", owner)).unread).toBe(0);

    const opened = await get<Conversation>(`/conversations/${id}`, ben);
    expect(opened.messages.map((m) => m.id)).toEqual([first, second]);
    expect((await get<{ unread: number }>("/conversations/unread", ben)).unread).toBe(0);
    expect((await get<NotificationList>("/me/notifications", ben)).items.find((n) => n.href === `/conversations/${id}`)?.read).toBe(true);

    // Only the sender, and only within 5 minutes.
    expect((await send(`/conversations/${id}/messages/${second}`, "DELETE", undefined, ben)).status).toBe(403);
    expect((await get<Conversation>(`/conversations/${id}`, owner)).messages.map((m) => m.can.remove)).toEqual([true, true]);
    expect((await send(`/conversations/${id}/messages/${second}`, "DELETE", undefined, owner)).status).toBe(204);
    expect((await get<Conversation>(`/conversations/${id}`, ben)).messages.map((m) => m.id)).toEqual([first]);
    await inDemo(sql`update app.messages set sent_at = now() - interval '6 minutes' where id = ${first}::uuid`);
    expect((await get<Conversation>(`/conversations/${id}`, owner)).messages[0]!.can.remove).toBe(false);
    const late = await send(`/conversations/${id}/messages/${first}`, "DELETE", undefined, owner);
    expect(late.status).toBe(409);
    expect(await message(late)).toContain("5 minutes");
  });

  it("MSG-01 a group is renamed, grows and is left; who left no longer reads it", async () => {
    const id = await start(cara, [ana, ben], "North team");
    expect(await message(await send("/conversations", "POST", { staffIds: [ana, ben] }, cara))).toBe("Enter the group name");
    await write(id, cara, "First message");
    expect((await send(`/conversations/${id}`, "PATCH", { name: "North region team" }, ana)).status).toBe(204);
    expect((await send(`/conversations/${id}/people`, "POST", { staffIds: [ops] }, ben)).status).toBe(204);
    const joined = await get<Conversation>(`/conversations/${id}`, ops);
    expect(joined).toMatchObject({ name: "North region team", can: { rename: true, add: true, leave: true, removePeople: true } });
    expect(joined.messages.map((m) => m.body)).toEqual(["First message"]);

    expect((await send(`/conversations/${id}/leave`, "POST", {}, ben)).status).toBe(204);
    expect(await status(`/conversations/${id}`, ben)).toBe(404);
    expect((await send(`/conversations/${id}/messages`, "POST", { body: "still here?" }, ben)).status).toBe(404);
    const after = await get<Conversation>(`/conversations/${id}`, cara);
    expect(after.people.find((p) => p.id === ben)).toMatchObject({ current: false });
  });

  it("MSG-01 adding people to a one-to-one starts a new named group; the one-to-one stays as it was (D-136)", async () => {
    const pair = await start(ana, [cara]);
    await write(pair, ana, "Just us");
    const add = (body: object) => send(`/conversations/${pair}/people`, "POST", body, cara);
    expect(await message(await add({ staffIds: [ben] }))).toBe("Enter the group name");
    const res = await add({ staffIds: [ben], name: "Thursday swap" });
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    expect(id).not.toBe(pair);

    const group = await get<Conversation>(`/conversations/${id}`, ben);
    expect(group).toMatchObject({ kind: "group", name: "Thursday swap", messages: [], can: { removePeople: true } });
    expect(group.people.map((p) => p.id).sort()).toEqual([ana, ben, cara].sort());
    const still = await get<Conversation>(`/conversations/${pair}`, ana);
    expect(still).toMatchObject({ kind: "direct", name: null, others: [{ id: cara }] });
    expect(still.messages.map((m) => m.body)).toEqual(["Just us"]);
    expect(await status(`/conversations/${pair}`, ben)).toBe(404);
  });

  it("MSG-01 a group's member takes someone else out; they no longer read it and may be added back", async () => {
    const id = await start(cara, [ana, ben], "Take out");
    await write(id, ben, "Ben was here");
    expect(await message(await send(`/conversations/${id}/people/${cara}`, "DELETE", undefined, cara))).toBe("To take yourself out, leave the group");
    expect((await send(`/conversations/${id}/people/${ben}`, "DELETE", undefined, ana)).status).toBe(204);
    expect((await send(`/conversations/${id}/people/${ben}`, "DELETE", undefined, ana)).status).toBe(404);
    expect(await status(`/conversations/${id}`, ben)).toBe(404);
    expect((await send(`/conversations/${id}/people/${ana}`, "DELETE", undefined, ben)).status).toBe(404);
    const after = await get<Conversation>(`/conversations/${id}`, cara);
    expect(after.people.find((p) => p.id === ben)).toMatchObject({ current: false });
    expect(after.messages.map((m) => m.body)).toEqual(["Ben was here"]);

    const pair = await start(ana, [ben]);
    expect(await message(await send(`/conversations/${pair}/people/${ben}`, "DELETE", undefined, ana))).toContain("Add people to start a group");
    expect((await send(`/conversations/${id}/people`, "POST", { staffIds: [ben] }, cara)).status).toBe(204);
    expect(await status(`/conversations/${id}`, ben)).toBe(200);
  });

  it("MSG-04 a person made inactive leaves every conversation and is no longer someone to write to", async () => {
    const dave = await person("Dave Leaving", ["consultant"]);
    const direct = await start(ana, [dave]);
    const group = await start(cara, [dave, ana], "Leavers test");
    await write(direct, ana, "Before you go");

    expect((await send(`/staff/${dave}`, "PATCH", { active: false }, owner)).status).toBe(200);
    const [open] = await inDemo<{ n: number }>(
      sql`select count(*)::int as n from app.conversation_members where staff_id = ${dave}::uuid and left_at is null`,
    );
    expect(open!.n).toBe(0);
    expect((await get<MessagePeople>("/conversations/people", ana)).people.map((p) => p.id)).not.toContain(dave);
    expect(await message(await send("/conversations", "POST", { staffIds: [dave] }, ben))).toBe("Choose people who work here now");
    // The others keep the conversation and what was said.
    expect((await get<Conversation>(`/conversations/${direct}`, ana)).messages.map((m) => m.body)).toEqual(["Before you go"]);
    expect((await get<Conversation>(`/conversations/${group}`, cara)).people.find((p) => p.id === dave)).toMatchObject({ current: false });

    // Back again: writing to Ana reopens their one-to-one with what was said; the group needs a member to add him.
    const again = await send(`/staff/${dave}`, "PATCH", { active: true }, owner);
    expect(again.status).toBe(200);
    const back = await send("/conversations", "POST", { staffIds: [ana] }, dave);
    expect(back.status).toBe(200);
    expect(((await back.json()) as { id: string }).id).toBe(direct);
    expect((await get<Conversation>(`/conversations/${direct}`, dave)).messages.map((m) => m.body)).toEqual(["Before you go"]);
    expect(await status(`/conversations/${group}`, dave)).toBe(404);
    // The office sees who is in a conversation, but never adds anyone, itself included.
    await expect(
      withTenant(t.app.db, { tenantId, userId: owner, roles: ["owner"] }, (tx) => tx.insert(conversationMembers).values({ conversationId: group, staffId: owner })),
    ).rejects.toThrow();
  });

  it("MSG-02 a portal session reads no conversation, member or message", async () => {
    const id = await start(ana, [cara], "Portal check");
    await write(id, ana, "Not for the portal");
    const seen = await withTenant(t.app.db, { tenantId, portal: { userId: randomUUID(), clientIds: [] } }, async (tx) => ({
      conversations: await tx.select().from(conversations),
      members: await tx.select().from(conversationMembers),
      messages: await tx.select().from(messages),
    }));
    expect(seen).toEqual({ conversations: [], members: [], messages: [] });
  });
});
