// A client's visit code for the binder: made with the client, replaced when
// lost or damaged, turned off at discharge. And the steps their H.E.L.P. card
// prints (CLIENT-04, CLIENT-06, VISIT-02, D-113). Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientCardSheet, ClientDetail, ClientOverview, PublicCard, RegionalCenterSummary } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { cardPrefix } from "../src/cards.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, siteOrigin: "http://{host}:3002" });
const call = (path: string, init?: RequestInit, as = host) => app().request(`http://x/api/v1${path}`, { ...init, headers: { host: as, ...init?.headers } });
const send = (path: string, method: string, body?: object) =>
  call(path, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
const json = <T>(res: Response) => res.json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

let tenantId: string;
let center: string;
const newClient = async (firstName: string) =>
  json<ClientDetail>(await send("/clients", "POST", { firstName, lastName: "Cardtest", dob: "2013-02-03", regionalCenterId: center, services: ["crisis"] }));
const tokenOf = async (shortCode: string) => {
  const [row] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ token: string }>(sql`select token from app.cards where short_code = ${shortCode}`));
  return row!.token;
};

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  center = (await json<{ items: RegionalCenterSummary[] }>(await call("/settings/regional-centers"))).items[0]!.id;
});
afterAll(async () => {
  await t?.drop();
});

describe("visit codes and the H.E.L.P. card (CLIENT-04, CLIENT-06, VISIT-02)", () => {
  it("CLIENT-04 a new client gets a visit code at once, whose QR code opens the agency's own page and names no one", async () => {
    const client = await newClient("Ada");
    const sheet = await json<ClientCardSheet>(await call(`/clients/${client.id}/card`));
    expect(sheet.client).toEqual({ id: client.id, initials: "A.C.", status: "active" });
    expect(sheet.card!.shortCode).toMatch(/^[A-Z]{2,4}-[A-Z2-7]{4}$/);
    expect(sheet.card!.url).toMatch(/^http:\/\/demo\.localhost:3002\/c\/[A-Z2-7]{26}$/);
    expect(sheet.card!.url).not.toMatch(/Ada|Cardtest/i);
    expect(sheet.past).toEqual([]);
    expect(sheet.help).toBeNull();
    const overview = await json<ClientOverview>(await call(`/clients/${client.id}/overview`));
    expect(overview.card?.shortCode).toBe(sheet.card!.shortCode);
  });

  it("VISIT-02 replacing a visit code needs a reason and turns the old one off at once", async () => {
    const client = await newClient("Bea");
    const first = (await json<ClientCardSheet>(await call(`/clients/${client.id}/card`))).card!;
    expect(await message(await send(`/clients/${client.id}/card`, "POST", {}))).toMatch(/Say why/);
    expect(await message(await send(`/clients/${client.id}/card`, "POST", { reason: "stolen" }))).toMatch(/lost, damaged or replaced/);
    const res = await send(`/clients/${client.id}/card`, "POST", { reason: "lost" });
    expect(res.status).toBe(201);
    const after = await json<ClientCardSheet>(res);
    expect(after.card!.shortCode).not.toBe(first.shortCode);
    expect(after.card!.url).not.toBe(first.url);
    expect(after.past).toEqual([expect.objectContaining({ shortCode: first.shortCode, reason: "lost" })]);
    // The public page no longer shows the old code.
    const old = await json<PublicCard>(await call(`/public/cards/${await tokenOf(first.shortCode)}`, undefined, "demo.localhost"));
    expect(old.shortCode).toBeNull();
  });

  it("CLIENT-06 discharge turns the visit code off; a client taken back gets a new one, never the old one", async () => {
    const client = await newClient("Cy");
    const first = (await json<ClientCardSheet>(await call(`/clients/${client.id}/card`))).card!;
    expect((await send(`/clients/${client.id}`, "PATCH", { status: "discharged" })).status).toBe(200);
    const off = await json<ClientCardSheet>(await call(`/clients/${client.id}/card`));
    expect(off.card).toBeNull();
    expect(off.past[0]).toMatchObject({ shortCode: first.shortCode, reason: "discharged" });
    expect(await message(await send(`/clients/${client.id}/card`, "POST", {}))).toMatch(/discharged individual gets no visit code/);

    expect((await send(`/clients/${client.id}`, "PATCH", { status: "active" })).status).toBe(200);
    const back = await json<ClientCardSheet>(await call(`/clients/${client.id}/card`));
    expect(back.card!.shortCode).not.toBe(first.shortCode);
    const events = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string }>(sql`select action from app.audit_events where entity = 'card' and client_id = ${client.id} order by at, id`),
    );
    expect(events.map((e) => e.action)).toEqual(["create", "view", "update", "view", "create", "view"]);
  });

  it("CLIENT-04 the card prints the first steps of the newest final plan that puts steps on the card", async () => {
    const client = await newClient("Dee");
    const plan = await json<{ id: string }>(await send("/plans", "POST", { clientId: client.id, type: "crisis" }));
    await send(`/plans/${plan.id}`, "PATCH", { key: "triggers", value: ["Loud rooms"] });
    await send(`/plans/${plan.id}`, "PATCH", {
      key: "deescalation",
      value: ["Give space", "Lower your voice", "Offer the blue blanket", "Call the BCBA", "Fifth step"].map((title) => ({ title, do: "Do it", say: "" })),
    });
    await send(`/plans/${plan.id}`, "PATCH", { key: "when_to_call", value: [{ label: "Crisis line", detail: "After 15 minutes" }] });
    // Not final yet: nothing prints.
    expect((await json<ClientCardSheet>(await call(`/clients/${client.id}/card`))).help).toBeNull();
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.plans set status = 'final', sent_at = now(), final_at = now() where id = ${plan.id}`));
    const sheet = await json<ClientCardSheet>(await call(`/clients/${client.id}/card`));
    // The demo agency's safety plan prints 4 steps.
    expect(sheet.help).toEqual({ planTitle: "Safety plan", steps: ["Give space", "Lower your voice", "Offer the blue blanket", "Call the BCBA"] });
  });

  it("CLIENT-04 card codes start with the agency's letters", () => {
    expect(cardPrefix("T&K", "tk")).toBe("TK");
    expect(cardPrefix(null, "riverbend")).toBe("RIVE");
    expect(cardPrefix("Harbor", "demo")).toBe("HARB");
    expect(cardPrefix("H", "x")).toBe("XX");
  });
});
