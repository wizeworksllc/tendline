// News and library (CONTENT-01 to CONTENT-08): items written by the office,
// read by the people they are addressed to. Synthetic staff and words only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage } from "@tendline/adapter-storage";
import { memoryEmail } from "@tendline/adapter-email";
import type {
  ContentConfirmations,
  ContentDetail,
  ContentDraft,
  ContentInput,
  ContentList,
  ContentMedia,
  ContentPage,
  ContentReach,
  ContentSaved,
  ContentShelf,
  ContentToday,
  NotificationList,
  PublicSite,
} from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { readMinutesOf } from "@tendline/contracts";

let t: TestDatabase;
let tenantId: string;
const HOST = "app.demo.localhost";
const SITE = "demo.localhost";
const ids: Record<"owner" | "ops" | "bcba" | "north" | "south" | "billing", string> = { owner: "", ops: "", bcba: "", north: "", south: "", billing: "" };

// One store for the whole file, so an upload can be read back (CONTENT-05).
const storage = memoryStorage();
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage, email: memoryEmail() });
const as = (who: keyof typeof ids, path: string, method = "GET", body?: unknown, headers: Record<string, string> = {}) =>
  app().request(`http://x/api/v1${path}`, {
    method,
    headers: { host: HOST, "x-tendline-dev-staff": ids[who], "content-type": "application/json", ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = <T>(res: Response) => res.json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

const inAWeek = () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
const announcement = (over: Partial<ContentInput> = {}): ContentInput => ({
  kind: "announcement",
  audience: ["consultant"],
  regions: [],
  pinned: false,
  requireConfirm: false,
  endsOn: inAWeek(),
  title: { en: "New mileage rate from January 1", es: null },
  body: { en: [{ kind: "text", text: "From January 1, mileage is paid at **$0.725 a mile**." }, { kind: "heading", text: "What changes for you" }, { kind: "list", items: ["Nothing to do in the app"] }], es: null },
  ...over,
});

async function publish(who: keyof typeof ids, input: ContentInput) {
  const saved = await json<ContentSaved>(await as(who, "/content", "POST", input));
  expect((await as(who, `/content/${saved.id}/publish`, "POST", { at: null })).status).toBe(200);
  return saved.id;
}

beforeAll(async () => {
  t = await createTestDatabase();
  const ownerUrl = t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
  await importTenants({ ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tenantId = (await resolveTenant(t.app.db, HOST))!.tenantId;
  const people: [keyof typeof ids, string, string, string | null][] = [
    ["owner", "Olivia Owner", "{owner}", null],
    ["ops", "Oscar Ops", "{operations}", null],
    ["bcba", "Bea Bcba", "{bcba}", "North"],
    ["north", "Nora North", "{consultant}", "North"],
    ["south", "Sam South", "{consultant}", "South"],
    ["billing", "Bill Billing", "{billing}", null],
  ];
  await withTenant(t.app.db, { tenantId }, async (tx) => {
    for (const [key, name, roles, region] of people) {
      const [row] = await tx.execute<{ id: string }>(sql`insert into app.staff (name, email, roles, title, region, languages)
        values (${name}, ${`${key}-${randomUUID().slice(0, 6)}@staff.example.test`}, ${roles}::text[], 'Staff', ${region}, ${key === "south" ? "{en,es}" : "{en}"}::text[]) returning id`);
      ids[key] = row!.id;
    }
  });
});
afterAll(async () => {
  await t?.drop();
});

describe("news and library", () => {
  it("CONTENT-01 an announcement needs a last day, stays a draft until published, then reaches its audience only", async () => {
    expect(await message(await as("owner", "/content", "POST", { ...announcement(), endsOn: null }))).toMatch(/last day/);
    const saved = await json<ContentSaved>(await as("owner", "/content", "POST", announcement()));
    expect(saved.version).toBe(1);
    // A draft is the office's alone.
    expect((await as("north", `/content/${saved.id}`)).status).toBe(404);
    expect((await json<ContentList>(await as("north", "/content"))).items.map((i) => i.id)).not.toContain(saved.id);
    expect((await json<ContentList>(await as("owner", "/content?view=draft"))).items.map((i) => i.id)).toContain(saved.id);

    expect((await as("owner", `/content/${saved.id}/publish`, "POST", { at: null })).status).toBe(200);
    const list = await json<ContentList>(await as("north", "/content"));
    expect(list.canPublish).toBe(false);
    const row = list.items.find((i) => i.id === saved.id)!;
    expect(row).toMatchObject({ status: "live", unread: true, confirmed: null, sentTo: null });
    // CONTENT-02: billing is not in the audience, so the API never shows it to them.
    expect((await as("billing", `/content/${saved.id}`)).status).toBe(404);
    expect((await json<ContentList>(await as("billing", "/content"))).items.map((i) => i.id)).not.toContain(saved.id);
  });

  it("CONTENT-02 an item narrowed to a region reaches only the staff there", async () => {
    const id = await publish("owner", announcement({ title: { en: "North office parking", es: null }, regions: ["North"] }));
    expect((await as("north", `/content/${id}`)).status).toBe(200);
    expect((await as("south", `/content/${id}`)).status).toBe(404);
    const reach = await json<ContentReach>(await as("owner", "/content/reach?audience=consultant&regions=North"));
    expect(reach.staff).toBe(1);
    expect(reach.regions).toEqual(["North", "South"]);
  });

  it("CONTENT-03 Today shows unread announcements, required first, at most two, and drops one once read", async () => {
    const pinned = await publish("owner", announcement({ title: { en: "Pinned office hours", es: null }, pinned: true, audience: ["crisis", "consultant"] }));
    const required = await publish("owner", announcement({ title: { en: "Read the on-call steps", es: null }, requireConfirm: true }));
    const today = await json<ContentToday>(await as("south", "/me/content"));
    expect(today.cards).toHaveLength(2);
    expect(today.cards[0]).toMatchObject({ id: required, requireConfirm: true });
    expect(today.cards[1]).toMatchObject({ id: pinned, pinned: true });
    expect(today.more).toBeGreaterThan(0);
    expect(today.cards[0]!.summary).not.toContain("**");
    // Opening it records the read; an unread announcement that is read leaves Today.
    await as("south", `/content/${pinned}`);
    expect((await json<ContentToday>(await as("south", "/me/content"))).cards.map((c) => c.id)).not.toContain(pinned);
    // A required one stays until confirmed.
    await as("south", `/content/${required}`);
    expect((await json<ContentToday>(await as("south", "/me/content"))).cards.map((c) => c.id)).toContain(required);
  });

  it("CONTENT-04 a confirmation records the version read in the audit log, and one reminder goes to the rest", async () => {
    const id = await publish("owner", announcement({ title: { en: "Confirm the new mileage rate", es: null }, requireConfirm: true }));
    // Not required: nothing to confirm.
    const plain = await publish("owner", announcement({ title: { en: "Nothing to confirm", es: null } }));
    expect((await as("north", `/content/${plain}/confirm`, "POST")).status).toBe(409);

    expect((await as("north", `/content/${id}`)).status).toBe(200);
    const confirmed = await json<{ confirmedVersion: number }>(await as("north", `/content/${id}/confirm`, "POST"));
    expect(confirmed.confirmedVersion).toBe(1);
    const detail = await json<ContentDetail>(await as("north", `/content/${id}`));
    expect(detail.confirmedVersion).toBe(1);
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { version: number } }>(sql`select detail from app.audit_events where entity = 'content' and action = 'sign' and entity_id = ${id} and actor_id = ${ids.north}`),
    );
    expect(row!.detail.version).toBe(1);

    const results = await json<ContentConfirmations>(await as("owner", `/content/${id}/confirmations?view=all`));
    expect(results).toMatchObject({ sentTo: 2, confirmed: 1, notOpened: 1, remindedAt: null });
    // The item's own page gives the office the same counts, and a reader none.
    expect(await json<ContentDetail>(await as("owner", `/content/${id}`))).toMatchObject({ sentTo: 2, confirmed: 1 });
    expect(await json<ContentDetail>(await as("north", `/content/${id}`))).toMatchObject({ sentTo: null, confirmed: null });
    expect(results.people.find((p) => p.id === ids.south)).toMatchObject({ confirmedAt: null, openedAt: null, spanish: true });
    expect((await json<ContentConfirmations>(await as("owner", `/content/${id}/confirmations`))).people.map((p) => p.id)).toEqual([ids.south]);
    // Only the office sees who confirmed.
    expect((await as("north", `/content/${id}/confirmations`)).status).toBe(403);

    const reminded = await json<ContentConfirmations>(await as("owner", `/content/${id}/remind`, "POST"));
    expect(reminded.remindedAt).not.toBeNull();
    expect(await message(await as("owner", `/content/${id}/remind`, "POST"))).toMatch(/already/);
    const south = await json<NotificationList>(await as("south", "/me/notifications"));
    expect(south.items.find((n) => n.kind === "content_reminder")).toMatchObject({ href: `/library/${id}`, subject: "Confirm the new mileage rate" });
    expect((await json<NotificationList>(await as("north", "/me/notifications"))).items.some((n) => n.kind === "content_reminder")).toBe(false);
  });

  it("CONTENT-04 a new version asks for a new confirmation, even after the reader opens it", async () => {
    const input = announcement({ title: { en: "Confirm the new parking rule", es: null }, requireConfirm: true });
    const id = await publish("owner", input);
    await as("north", `/content/${id}`);
    await as("north", `/content/${id}/confirm`, "POST");
    expect((await json<ContentList>(await as("north", "/content"))).items.find((i) => i.id === id)).toMatchObject({ confirmedByMe: true });

    await as("owner", `/content/${id}`, "PUT", { ...input, body: { en: [{ kind: "text" as const, text: "Park on the street after 6 pm." }], es: null } });
    await as("owner", `/content/${id}/publish`, "POST", { at: null });
    // Opening version 2 does not confirm it.
    await as("north", `/content/${id}`);
    expect((await json<ContentList>(await as("north", "/content"))).items.find((i) => i.id === id)).toMatchObject({ confirmedByMe: false, updated: false });
    expect((await json<{ cards: { id: string }[] }>(await as("north", "/me/content"))).cards.map((c) => c.id)).toContain(id);
    expect(await json<ContentConfirmations>(await as("owner", `/content/${id}/confirmations?view=all`))).toMatchObject({ confirmed: 0, liveVersion: 2 });
  });

  it("CONTENT-05 a save with new words adds a version; readers see the new one once it is published, marked updated", async () => {
    const input = announcement({ kind: "article", endsOn: null, title: { en: "Writing a session note that passes review", es: null } });
    const id = await publish("owner", input);
    await as("north", `/content/${id}`);
    // Same words: no new version.
    expect((await json<ContentSaved>(await as("owner", `/content/${id}`, "PUT", { ...input, pinned: true }))).version).toBe(1);
    const changed = { ...input, body: { en: [{ kind: "text" as const, text: "Write what you saw, not what you think." }], es: null } };
    expect((await json<ContentSaved>(await as("owner", `/content/${id}`, "PUT", changed))).version).toBe(2);
    const draft = await json<ContentDraft>(await as("owner", `/content/${id}/edit`));
    expect(draft).toMatchObject({ version: 2, liveVersion: 1, unpublished: true });
    expect(draft.versions.map((v) => v.version)).toEqual([2, 1]);
    // Readers still see version 1 until it is published.
    expect((await json<ContentDetail>(await as("north", `/content/${id}`))).body[0]).toMatchObject({ text: expect.stringContaining("$0.725") });
    await as("owner", `/content/${id}/publish`, "POST", { at: null });
    const list = await json<ContentList>(await as("north", "/content?view=article"));
    expect(list.items.find((i) => i.id === id)).toMatchObject({ updated: true, liveVersion: 2 });
    const detail = await json<ContentDetail>(await as("north", `/content/${id}`));
    expect(detail).toMatchObject({ updated: true, liveVersion: 2, body: [{ kind: "text", text: "Write what you saw, not what you think." }] });
    // No HTML: an unknown block kind or a script link is refused.
    expect((await as("owner", "/content", "POST", { ...input, body: { en: [{ kind: "html", text: "<b>x</b>" }], es: null } })).status).toBe(400);
    expect(await message(await as("owner", "/content", "POST", { ...input, body: { en: [{ kind: "link", text: "x", href: "javascript:alert(1)" }], es: null } }))).toMatch(/https/);
  });

  it("CONTENT-05 a scheduled item waits for its time", async () => {
    const saved = await json<ContentSaved>(await as("owner", "/content", "POST", announcement({ title: { en: "Scheduled notice", es: null } })));
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    expect((await as("owner", `/content/${saved.id}/publish`, "POST", { at: { day: tomorrow, time: "08:00" } })).status).toBe(200);
    expect((await json<ContentList>(await as("owner", "/content"))).items.find((i) => i.id === saved.id)!.status).toBe("scheduled");
    expect((await as("north", `/content/${saved.id}`)).status).toBe(404);
    expect(await message(await as("owner", `/content/${saved.id}/publish`, "POST", { at: { day: "2020-01-01", time: "08:00" } }))).toMatch(/from now on/);
  });

  it("CONTENT-06 a Spanish reader sees Spanish when it exists, else English with a note", async () => {
    const id = await publish("owner", announcement({ title: { en: "Office closed Friday", es: "Oficina cerrada el viernes" }, body: { en: [{ kind: "text", text: "Closed." }], es: [{ kind: "text", text: "Cerrada." }] } }));
    const es = await json<ContentDetail>(await as("south", `/content/${id}`, "GET", undefined, { "x-tendline-lang": "es" }));
    expect(es).toMatchObject({ lang: "es", fallback: false, title: "Oficina cerrada el viernes", hasSpanish: true });
    const only = await publish("owner", announcement({ title: { en: "English only", es: null } }));
    expect(await json<ContentDetail>(await as("south", `/content/${only}?lang=es`))).toMatchObject({ lang: "en", fallback: true, hasSpanish: false });
    expect(await message(await as("owner", "/content", "POST", announcement({ title: { en: "Half", es: "Medio" } })))).toMatch(/Spanish/);
  });

  it("CONTENT-02 reading time counts the words at 200 a minute, at least 1", () => {
    const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");
    expect(readMinutesOf([])).toBe(1);
    expect(readMinutesOf([{ kind: "heading", text: words(400) }, { kind: "list", items: [words(300), words(300)] }])).toBe(5);
    expect(readMinutesOf([{ kind: "text", text: words(700) }, { kind: "image", mediaId: "x", alt: words(500), width: 1, height: 1 }])).toBe(4);
  });

  it("CONTENT-07 a save warns when the text holds what looks like a client ID", async () => {
    const saved = await json<ContentSaved>(await as("owner", "/content", "POST", announcement({ body: { en: [{ kind: "text", text: "Call about 7654321 today." }], es: null } })));
    expect(saved.warnings).toEqual([{ kind: "id", text: "7654321" }]);
  });

  it("CONTENT-08 BCBAs publish only when the agency allows it; the public website shows public items", async () => {
    expect((await as("bcba", "/content", "POST", announcement())).status).toBe(403);
    expect((await json<ContentList>(await as("bcba", "/content"))).canPublish).toBe(false);
    expect((await as("owner", "/settings/rules", "PATCH", { contentBcbaPublish: true })).status).toBe(200);
    expect((await as("bcba", "/content", "POST", announcement())).status).toBe(201);
    await as("owner", "/settings/rules", "PATCH", { contentBcbaPublish: false });

    expect(await message(await as("owner", "/content", "POST", announcement({ audience: ["public"], requireConfirm: true })))).toMatch(/public website/i);
    const before = await json<PublicSite>(await app().request("http://x/api/v1/public/site", { headers: { host: SITE } }));
    expect(before.hasResources).toBe(false);
    const id = await publish("owner", announcement({ kind: "article", endsOn: null, audience: ["public", "family"], title: { en: "What to do when your child leaves the house", es: null } }));
    const shelf = await json<ContentShelf>(await app().request("http://x/api/v1/public/resources", { headers: { host: SITE } }));
    expect(shelf.items.map((i) => i.id)).toEqual([id]);
    const page = await json<ContentPage>(await app().request(`http://x/api/v1/public/resources/${id}`, { headers: { host: SITE } }));
    expect(page.title).toBe("What to do when your child leaves the house");
    expect(page.readMinutes).toBe(1);
    expect(shelf.items[0]!.readMinutes).toBe(1);
    expect((await json<PublicSite>(await app().request("http://x/api/v1/public/site", { headers: { host: SITE } }))).hasResources).toBe(true);
    // A staff-only item is never public.
    const staffOnly = await publish("owner", announcement({ title: { en: "Staff only", es: null } }));
    expect((await app().request(`http://x/api/v1/public/resources/${staffOnly}`, { headers: { host: SITE } })).status).toBe(404);
    // Taken down, it leaves the website.
    await as("owner", `/content/${id}/archive`, "POST");
    expect((await json<ContentShelf>(await app().request("http://x/api/v1/public/resources", { headers: { host: SITE } }))).items).toEqual([]);
  });

  it("CONTENT-02 a portal session reads only live items for families or facilities (row-level security)", async () => {
    const family = await publish("owner", announcement({ kind: "article", endsOn: null, audience: ["family"], title: { en: "For families", es: null } }));
    const staffOnly = await publish("owner", announcement({ title: { en: "Staff memo", es: null } }));
    const draft = await json<ContentSaved>(await as("owner", "/content", "POST", announcement({ audience: ["family"], title: { en: "Family draft", es: null } })));
    const seen = await withTenant(t.app.db, { tenantId, portal: { userId: randomUUID(), clientIds: [] } }, (tx) =>
      tx.execute<{ id: string }>(sql`select id from app.content_items`),
    );
    const visible = seen.map((r) => r.id);
    expect(visible).toContain(family);
    expect(visible).not.toContain(staffOnly);
    expect(visible).not.toContain(draft.id);
    await expect(
      withTenant(t.app.db, { tenantId, portal: { userId: randomUUID(), clientIds: [] } }, (tx) => tx.execute(sql`update app.content_items set pinned = true where id = ${family}`)),
    ).rejects.toThrow();
    const [after] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ pinned: boolean }>(sql`select pinned from app.content_items where id = ${family}`));
    expect(after!.pinned).toBe(false);
  });

  const upload = (who: keyof typeof ids, id: string, kind: string, bytes: Uint8Array, name: string) => {
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", new File([bytes as Uint8Array<ArrayBuffer>], name));
    return app().request(`http://x/api/v1/content/${id}/media`, { method: "POST", body: form, headers: { host: HOST, "x-tendline-dev-staff": ids[who] } });
  };

  it("CONTENT-05 a picture and a PDF are uploaded to an item, described, and sent only to those who may read it", async () => {
    const picture = new Uint8Array(await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#336699" } }).jpeg().toBuffer());
    const pdf = new TextEncoder().encode("%PDF-1.4\n% made up\n%%EOF\n");
    const article = announcement({ kind: "article", endsOn: null, audience: ["consultant", "public"], title: { en: "Parking map", es: null } });
    // A new item has nowhere to keep an upload yet.
    expect(await message(await as("owner", "/content", "POST", { ...article, body: { en: [{ kind: "image", mediaId: randomUUID(), alt: "Map" }], es: null } }))).toMatch(/Save the item before/);
    const { id } = await json<ContentSaved>(await as("owner", "/content", "POST", article));

    expect((await upload("north", id, "image", picture, "map.jpg")).status).toBe(403);
    expect(await message(await upload("owner", id, "image", pdf, "map.jpg"))).toMatch(/not a picture/);
    expect(await message(await upload("owner", id, "file", picture, "rules.pdf"))).toMatch(/not a PDF/);
    const res = await upload("owner", id, "image", picture, "map.jpg");
    expect(res.status).toBe(201);
    const image = await json<ContentMedia>(res);
    // Saved again as WebP, no wider than 1600.
    expect(image).toMatchObject({ kind: "image", contentType: "image/webp", width: 1600, height: 800, name: "picture.webp" });
    const file = await json<ContentMedia>(await upload("owner", id, "file", pdf, "Parking rules.pdf"));
    expect(file).toMatchObject({ kind: "file", contentType: "application/pdf", width: null, name: "document.pdf" });

    const withMedia = (alt: string, mediaId = image.id) => ({
      ...article,
      body: { en: [{ kind: "text", text: "Where to park." }, { kind: "image", mediaId, alt }, { kind: "file", mediaId: file.id, text: "The parking rules" }], es: null },
    });
    expect(await message(await as("owner", `/content/${id}`, "PUT", withMedia("")))).toMatch(/description is empty/);
    expect(await message(await as("owner", `/content/${id}`, "PUT", withMedia("Map", file.id)))).toMatch(/was not uploaded to this item/);
    expect(await message(await as("owner", `/content/${id}`, "PUT", withMedia("Map", randomUUID())))).toMatch(/was not uploaded to this item/);
    expect((await as("owner", `/content/${id}`, "PUT", withMedia("The staff lot behind the office"))).status).toBe(200);
    // The stored facts are filled in from the upload, whatever the editor sent.
    const draft = await json<ContentDraft>(await as("owner", `/content/${id}/edit`));
    expect(draft.body.en[1]).toEqual({ kind: "image", mediaId: image.id, alt: "The staff lot behind the office", width: 1600, height: 800 });
    expect(draft.body.en[2]).toEqual({ kind: "file", mediaId: file.id, text: "The parking rules", name: "document.pdf", bytes: pdf.byteLength });

    // A draft: only the office opens its pictures.
    expect((await as("north", `/content/${id}/media/${image.id}`)).status).toBe(404);
    expect((await as("owner", `/content/${id}/media/${image.id}`)).status).toBe(200);
    expect((await as("owner", `/content/${id}/publish`, "POST", { at: null })).status).toBe(200);
    const sent = await as("north", `/content/${id}/media/${image.id}`);
    expect(sent.status).toBe(200);
    expect(sent.headers.get("content-type")).toBe("image/webp");
    expect(sent.headers.get("x-content-type-options")).toBe("nosniff");
    // Opened straight from the API, it can run nothing.
    expect(sent.headers.get("content-security-policy")).toMatch(/^sandbox; default-src 'none'/);
    const opened = await as("north", `/content/${id}/media/${file.id}?download=1`);
    expect(opened.headers.get("content-disposition")).toContain("attachment");
    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(pdf);
    // Billing is not in the audience; another item's ID does not open it.
    expect((await as("billing", `/content/${id}/media/${image.id}`)).status).toBe(404);
    const other = await publish("owner", announcement({ title: { en: "Another memo", es: null } }));
    expect((await as("north", `/content/${other}/media/${image.id}`)).status).toBe(404);
    // The public website shows a public item's pictures; a staff-only item has none to show.
    expect((await app().request(`http://x/api/v1/public/resources/${id}/media/${image.id}`, { headers: { host: SITE } })).status).toBe(200);
    expect((await app().request(`http://x/api/v1/public/resources/${other}/media/${image.id}`, { headers: { host: SITE } })).status).toBe(404);
  });

  it("CONTENT-05 a staff-only item's pictures never reach the portal or the website, and every upload is audited", async () => {
    const picture = new Uint8Array(await sharp({ create: { width: 40, height: 30, channels: 3, background: "#884422" } }).png().toBuffer());
    const staffOnly = (await json<ContentSaved>(await as("owner", "/content", "POST", announcement({ kind: "article", endsOn: null, title: { en: "Staff parking", es: null } })))).id;
    const forFamilies = (await json<ContentSaved>(await as("owner", "/content", "POST", announcement({ kind: "article", endsOn: null, audience: ["family"], title: { en: "Family parking", es: null } })))).id;
    const staffPic = await json<ContentMedia>(await upload("owner", staffOnly, "image", picture, "Juan Perez.png"));
    const familyPic = await json<ContentMedia>(await upload("owner", forFamilies, "image", picture, "lot.png"));
    // The uploaded name is never kept: it could name a client.
    expect(staffPic.name).toBe("picture.webp");
    const body = (mediaId: string) => ({ en: [{ kind: "image", mediaId, alt: "The lot" }], es: null });
    expect((await as("owner", `/content/${staffOnly}`, "PUT", { ...announcement({ kind: "article", endsOn: null, title: { en: "Staff parking", es: null } }), body: body(staffPic.id) })).status).toBe(200);
    expect((await as("owner", `/content/${forFamilies}`, "PUT", { ...announcement({ kind: "article", endsOn: null, audience: ["family"], title: { en: "Family parking", es: null } }), body: body(familyPic.id) })).status).toBe(200);

    const portalSees = () =>
      withTenant(t.app.db, { tenantId, portal: { userId: randomUUID(), clientIds: [] } }, (tx) => tx.execute<{ id: string }>(sql`select id from app.content_media`)).then((r) => r.map((x) => x.id));
    // A draft for families is not visible yet.
    expect(await portalSees()).not.toContain(familyPic.id);
    expect((await as("owner", `/content/${staffOnly}/publish`, "POST", { at: null })).status).toBe(200);
    expect((await as("owner", `/content/${forFamilies}/publish`, "POST", { at: null })).status).toBe(200);
    const seen = await portalSees();
    expect(seen).toContain(familyPic.id);
    expect(seen).not.toContain(staffPic.id);
    // The portal can never add one.
    await expect(
      withTenant(t.app.db, { tenantId, portal: { userId: randomUUID(), clientIds: [] } }, (tx) =>
        tx.execute(sql`insert into app.content_media (item_id, kind, name, content_type, size_bytes, sha256, width, height, blob_key)
          values (${forFamilies}, 'image', 'picture.webp', 'image/webp', 10, ${"0".repeat(64)}, 1, 1, 'k')`),
      ),
    ).rejects.toThrow();
    // The website serves only items published to it.
    const site = (item: string, m: string) => app().request(`http://x/api/v1/public/resources/${item}/media/${m}`, { headers: { host: SITE } });
    expect((await site(staffOnly, staffPic.id)).status).toBe(404);
    expect((await site(forFamilies, familyPic.id)).status).toBe(404);
    // Each upload is in the audit log against its item, with no file name.
    const logged = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'content' and entity_id = ${staffOnly} and detail ? 'media'`),
    );
    expect(logged).toHaveLength(1);
    expect(JSON.stringify(logged[0]!.detail)).not.toContain("Juan");
  });
});

describe("related items (CONTENT-01)", () => {
  it("CONTENT-01 lists other live items of the same kind the reader can open, the same audience first", async () => {
    const article = (title: string, audience: ContentInput["audience"]) =>
      announcement({ kind: "article", endsOn: null, audience, title: { en: title, es: `${title} (es)` }, body: { en: [{ kind: "text", text: "Read this." }], es: [{ kind: "text", text: "Lea esto." }] } });
    const main = await publish("owner", article("Mileage guide", ["consultant"]));
    const sameAudience = await publish("owner", article("Expenses guide", ["consultant"]));
    const billingOnly = await publish("owner", article("Invoice guide", ["billing"]));
    const draft = await json<ContentSaved>(await as("owner", "/content", "POST", article("Unpublished guide", ["consultant"])));
    const notice = await publish("owner", announcement({ title: { en: "Office closed Friday", es: null } }));

    const forNorth = await json<ContentDetail>(await as("north", `/content/${main}?lang=es`));
    const north = forNorth.related.map((r) => r.id);
    expect(north[0]).toBe(sameAudience);
    expect(forNorth.related[0]!.title).toBe("Expenses guide (es)");
    expect(north).not.toContain(main);
    expect(north).not.toContain(billingOnly);
    expect(north).not.toContain(draft.id);
    expect(north).not.toContain(notice);
    expect(forNorth.related.length).toBeLessThanOrEqual(3);

    // A publisher sees the live items of the kind, those sent to the same people first.
    expect((await json<ContentDetail>(await as("owner", `/content/${main}`))).related[0]!.id).toBe(sameAudience);
    // Billing staff never see the consultants' guides as related.
    const forBilling = (await json<ContentDetail>(await as("billing", `/content/${billingOnly}`))).related.map((r) => r.id);
    expect(forBilling).not.toContain(main);
    expect(forBilling).not.toContain(sameAudience);
  });
});
