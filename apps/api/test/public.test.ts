// The public website's routes: what the site shows, the referral form and the
// card page (WEB-01, REF-01, WEB-06). No user is signed in on any of them.
// Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage } from "@tendline/adapter-storage";
import { memoryEmail } from "@tendline/adapter-email";
import type { ClientDetail, ClientDocuments, PublicCard, PublicReferralSent, PublicSite, ReferralDetail, ReferralList } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const storage = memoryStorage();
const site = "demo.localhost";
const staff = "app.demo.localhost";
const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n");

const appWith = (email = memoryEmail(), trustForwardedHost = false) =>
  createApp({ db: t.app.db, trustForwardedHost, devNoAuth: true, storage, email });
const call = (app: ReturnType<typeof createApp>, path: string, host: string, init?: RequestInit) =>
  app.request(`http://x/api/v1${path}`, { ...init, headers: { host, ...init?.headers } });
const json = <T>(res: Response) => res.json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

let center: string;
const form = (fields: Record<string, string> = {}, file?: File) => {
  const f = new FormData();
  const all = {
    coordinatorName: "Dana Whitfield",
    coordinatorEmail: "Dana.Whitfield@Example.org",
    regionalCenterId: center,
    firstName: "Lena",
    lastName: "Marsh",
    dob: "2016-05-04",
    language: "en",
    service: "crisis",
    urgency: "week",
    reason: "Synthetic: needs help with routines at home.",
    city: "Visalia",
    ...fields,
  };
  for (const [k, v] of Object.entries(all)) f.set(k, v);
  if (file) f.set("file", file);
  return f;
};
const sendForm = (app: ReturnType<typeof createApp>, body: FormData, headers: Record<string, string> = {}) =>
  call(app, "/public/referrals", site, { method: "POST", body, headers });

beforeAll(async () => {
  t = await createTestDatabase();
  const ownerUrl = t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
  await importTenants({ ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  // A Regional Center that buys crisis services from the demo agency.
  const tenantId = (await resolveTenant(t.app.db, site))!.tenantId;
  const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute<{ id: string }>(sql`select regional_center_id as id from app.vendor_services where kind = 'crisis' and active limit 1`),
  );
  center = row!.id;
  await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`insert into app.agency_settings (referral_email) values ('intake@demo.example.test') on conflict (tenant_id) do update set referral_email = excluded.referral_email`));
});
afterAll(async () => { await t?.drop(); });

describe("public site (WEB-01)", () => {
  it("WEB-01 TEN-05 WEB-04 builds the site from each agency's own settings, on its own domain, with its sign-in addresses, and only for a known host", async () => {
    const app = appWith();
    const res = await call(app, "/public/site", site);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("public");
    const demo = await json<PublicSite>(res);
    expect(demo.regionalCenters.length).toBeGreaterThan(0);
    expect(demo.services.every((s) => s.codes.length > 0)).toBe(true);
    // WEB-04: the footer links to staff and family sign-in on the agency's own addresses.
    expect(demo.staffHost).toBe("app.demo.localhost");
    expect(demo.portalHost).toBe("portal.demo.localhost");

    const tk = await json<PublicSite>(await call(app, "/public/site", "tk.localhost"));
    expect(tk.staffHost).toBe("app.tk.localhost");
    expect(tk.portalHost).toBe("portal.tk.localhost");
    expect(tk.regionalCenters.map((c) => c.id)).not.toContain(demo.regionalCenters[0]!.id);

    expect((await call(app, "/public/site", "nobody.example.test")).status).toBe(404);
  });

  it("WEB-07 gives the footer the agency's address, vendor numbers and website details, and nothing from another agency", async () => {
    const app = appWith();
    const tenantId = (await resolveTenant(t.app.db, site))!.tenantId;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.agency_settings set mailing_address = '100 Example Way, Fresno, CA 93721', tagline = '{"en":"Behavior services.","es":"Servicios de conducta."}'::jsonb`),
    );
    const demo = await json<PublicSite>(await call(app, "/public/site", site));
    expect(demo.mailingAddress).toBe("100 Example Way, Fresno, CA 93721");
    expect(demo.website.tagline).toEqual({ en: "Behavior services.", es: "Servicios de conducta." });
    expect(demo.vendorNumbers.length).toBeGreaterThan(0);
    expect(new Set(demo.vendorNumbers).size).toBe(demo.vendorNumbers.length);

    const tk = await json<PublicSite>(await call(app, "/public/site", "tk.localhost"));
    expect(tk.mailingAddress).toBeNull();
    expect(tk.website.tagline).toBeNull();
    // The vendor numbers are the agency's own active ones, read under its own tenant.
    const tkId = (await resolveTenant(t.app.db, "tk.localhost"))!.tenantId;
    const own = await withTenant(t.app.db, { tenantId: tkId }, (tx) =>
      tx.execute<{ n: string }>(
        sql`select distinct s.vendor_number as n from app.vendor_services s join app.regional_centers c on c.id = s.regional_center_id where s.active and c.active order by 1`,
      ),
    );
    expect(tk.vendorNumbers).toEqual(own.map((r) => r.n));
  });
});

describe("public referral form (REF-01)", () => {
  it("REF-01 saves a referral with its file, and emails a confirmation and the intake inbox without names", async () => {
    const email = memoryEmail();
    const app = appWith(email);
    const res = await sendForm(app, form({}, new File([PDF], "../POS March.pdf", { type: "application/pdf" })));
    expect(res.status).toBe(201);
    const sent = await json<PublicReferralSent>(res);
    expect(sent.reference).toMatch(/^R-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(sent.respondBy.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // Staff see it in the queue with the file, the city and how soon.
    const list = await json<ReferralList>(await call(app, "/referrals?size=100", staff));
    const ids = list.items.map((r) => r.id);
    const details = await Promise.all(ids.map(async (id) => json<ReferralDetail>(await call(app, `/referrals/${id}`, staff))));
    const mine = details.find((d) => d.reference === sent.reference)!;
    expect(mine).toBeDefined();
    expect(mine.source).toBe("form");
    expect(mine.coordinator.email).toBe("dana.whitfield@example.org");
    expect(mine.city).toBe("Visalia");
    expect(mine.urgency).toBe("week");
    expect(mine.files).toHaveLength(1);
    expect(mine.files[0]!.fileName).not.toContain("/");
    const file = await call(app, `/referral-files/${mine.files[0]!.id}`, staff);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("application/pdf");
    expect(file.headers.get("cache-control")).toContain("no-store");

    expect(email.sent.map((m) => m.to).sort()).toEqual(["dana.whitfield@example.org", "intake@demo.example.test"]);
    for (const m of email.sent) {
      expect(m.subject).toContain(sent.reference);
      expect(`${m.subject}\n${m.text}`).not.toMatch(/Lena|Marsh|2016-05-04/);
    }
    expect(email.sent.find((m) => m.to === "dana.whitfield@example.org")!.replyTo).toBe("intake@demo.example.test");
  });

  it("REF-06 accepting a referral from the form puts its file on the new client's record, kept from the family", async () => {
    const app = appWith();
    const sent = await json<PublicReferralSent>(await sendForm(app, form({ firstName: "Iker", lastName: "Solano", city: "Madera" }, new File([PDF], "IPP 2026.pdf", { type: "application/pdf" }))));
    const list = await json<ReferralList>(await call(app, "/referrals?size=100", staff));
    const details = await Promise.all(list.items.map(async (r) => json<ReferralDetail>(await call(app, `/referrals/${r.id}`, staff))));
    const mine = details.find((d) => d.reference === sent.reference)!;

    const accepted = await call(app, `/referrals/${mine.id}/accept`, staff, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ services: ["crisis"], bcbaId: null, note: "" }),
    });
    expect(accepted.status, await accepted.clone().text()).toBe(200);
    const clientId = (await json<ReferralDetail>(accepted)).clientId!;
    // The city the coordinator typed is on the client too, so nobody types it again.
    expect((await json<ClientDetail>(await call(app, `/clients/${clientId}`, staff))).city).toBe("Madera");

    const docs = await json<ClientDocuments>(await call(app, `/clients/${clientId}/documents`, staff));
    expect(docs.items).toHaveLength(1);
    expect(docs.items[0]).toMatchObject({ kind: "referral", title: "IPP 2026.pdf", fileName: "IPP 2026.pdf", contentType: "application/pdf", familyCanSee: false });
    const file = await call(app, `/documents/${docs.items[0]!.id}/file`, staff);
    expect(file.status).toBe(200);
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(PDF);
    // The referral keeps its file too.
    expect((await call(app, `/referral-files/${mine.files[0]!.id}`, staff)).status).toBe(200);
  });

  it("REF-02 keeps the crisis referral details: what happened lately, the guardian and an interpreter", async () => {
    const app = appWith();
    const f = form({
      coordinatorEmail: "ref02@example.org",
      diagnosis: "Synthetic: autism",
      behaviors: "Synthetic: runs from the house when routines change.",
      living: "family_home",
      school: "Synthetic Elementary",
      guardianName: "Ana Marsh",
      guardianRole: "parent",
      guardianPhone: "(555) 010-0199",
      interpreter: "on",
    });
    f.append("risks", "elopement");
    f.append("risks", "police");
    const sent = await json<PublicReferralSent>(await sendForm(app, f));
    const list = await json<ReferralList>(await call(app, "/referrals?size=100", staff));
    const details = await Promise.all(list.items.map(async (r) => json<ReferralDetail>(await call(app, `/referrals/${r.id}`, staff))));
    const mine = details.find((d) => d.reference === sent.reference)!;
    expect(mine).toMatchObject({
      diagnosis: "Synthetic: autism",
      risks: ["elopement", "police"],
      living: "family_home",
      school: "Synthetic Elementary",
      guardianName: "Ana Marsh",
      guardianRole: "parent",
      guardianPhone: "(555) 010-0199",
      interpreter: true,
    });
    // The short form still sends: every detail is optional.
    const short = details.find((d) => d.reference !== sent.reference && d.source === "form")!;
    expect(short).toMatchObject({ risks: [], living: null, interpreter: false });
    // A box the form does not have is refused.
    const odd = form({ coordinatorEmail: "ref02@example.org" });
    odd.append("risks", "arson");
    expect((await sendForm(app, odd)).status).toBe(400);
  });

  it("REF-01 refuses a missing email, a service the Regional Center does not buy, and a file that is not a PDF or photo", async () => {
    const app = appWith();
    const noEmail = await sendForm(app, form({ coordinatorEmail: "" }));
    expect(noEmail.status).toBe(400);
    expect(await message(noEmail)).toMatch(/work email/);

    const tenantId = (await resolveTenant(t.app.db, site))!.tenantId;
    const offered = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ kind: string }>(sql`select distinct kind from app.vendor_services where regional_center_id = ${center} and active`),
    );
    const missing = ["crisis", "fbs", "consulting", "training"].find((k) => !offered.some((o) => o.kind === k));
    if (missing) {
      const notOffered = await sendForm(app, form({ service: missing }));
      expect(notOffered.status).toBe(400);
      expect(await message(notOffered)).toMatch(/don't offer that service/);
    }

    const exe = await sendForm(app, form({}, new File([new Uint8Array([0x4d, 0x5a, 0x90, 0])], "pos.pdf", { type: "application/pdf" })));
    expect(exe.status).toBe(400);
    expect(await message(exe)).toMatch(/not a PDF or a photo/);

    const badUrgency = await sendForm(app, form({ urgency: "yesterday" }));
    expect(badUrgency.status).toBe(400);
  });

  it("REF-01 answers a robot that fills the hidden field as if it worked, and keeps nothing", async () => {
    const email = memoryEmail();
    const app = appWith(email);
    const before = (await json<ReferralList>(await call(app, "/referrals?size=100", staff))).items.length;
    const res = await sendForm(app, form({ website: "http://spam.example.test" }));
    expect(res.status).toBe(201);
    expect((await json<PublicReferralSent>(res)).reference).toBe("R-0000-0000");
    expect((await json<ReferralList>(await call(app, "/referrals?size=100", staff))).items.length).toBe(before);
    expect(email.sent).toHaveLength(0);
  });

  it("REF-01 limits one sender to 10 sends an hour, and other senders still get through", async () => {
    const app = appWith(memoryEmail(), true);
    const from = (ip: string) => ({ "x-forwarded-for": ip, "x-forwarded-host": site });
    for (let i = 0; i < 10; i++) {
      expect((await sendForm(app, form({ website: "x" }), from("203.0.113.7"))).status).toBe(201);
    }
    const blocked = await sendForm(app, form({ website: "x" }), from("203.0.113.7"));
    expect(blocked.status).toBe(429);
    expect(await message(blocked)).toMatch(/Too many referrals/);
    expect((await sendForm(app, form({ website: "x" }), from("203.0.113.8"))).status).toBe(201);
  });
});

describe("public card page (WEB-06)", () => {
  it("WEB-06 gives a card's short code only, nothing for a turned-off card, and 404 for anything else", async () => {
    const app = appWith();
    const tenantId = (await resolveTenant(t.app.db, site))!.tenantId;
    const client = await json<ClientDetail>(
      await call(app, "/clients", staff, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ firstName: "Card", lastName: "Fixture", dob: "2014-02-03", regionalCenterId: center, services: ["crisis"] }),
      }),
    );
    expect(client.id).toBeDefined();
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      // The client got a card when added (CLIENT-04); these fixed ones take its place.
      await tx.execute(sql`update app.cards set deactivated_at = now(), deactivated_reason = 'reissued' where client_id = ${client.id} and deactivated_at is null`);
      await tx.execute(sql`insert into app.cards (client_id, token, short_code, deactivated_at, deactivated_reason)
        values (${client.id}, 'PUBLICCARDTOKENFIXTUREAAAA', 'DE-PUB1', null, null),
               (${client.id}, 'PUBLICCARDTOKENFIXTUREBBBB', 'DE-PUB0', now(), 'reissued')`);
    });

    const live = await call(app, "/public/cards/PUBLICCARDTOKENFIXTUREAAAA", site);
    expect(live.status).toBe(200);
    expect(live.headers.get("cache-control")).toBe("no-store");
    const body = await json<PublicCard>(live);
    expect(body).toEqual({ shortCode: "DE-PUB1" });
    expect(JSON.stringify(body)).not.toMatch(/Card|Fixture/);

    expect(await json<PublicCard>(await call(app, "/public/cards/PUBLICCARDTOKENFIXTUREBBBB", site))).toEqual({ shortCode: null });
    expect((await call(app, "/public/cards/not-a-token", site)).status).toBe(404);
    expect((await call(app, "/public/cards/AAAAAAAAAAAAAAAAAAAAAAAAAA", site)).status).toBe(404);
    // Another agency's address never finds this agency's card.
    expect((await call(app, "/public/cards/PUBLICCARDTOKENFIXTUREAAAA", "tk.localhost")).status).toBe(404);
  });
});
