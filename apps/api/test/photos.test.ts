// PLAT-12: photos of staff, clients and facilities: who may add one, what is
// kept of the file, and that a client's photo reaches only those who see the
// client. Synthetic people and made-up pictures only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { sql } from "drizzle-orm";
import { importTenants } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage } from "@tendline/adapter-storage";
import type { AuditLog, ClientDetail, ClientList, FacilityList, PartnerPlaces, PhotoAnswer, RegionalCenterSummary, StaffDetail, StaffList } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const storage = memoryStorage();
const host = "app.demo.localhost";
const other = "app.tk.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage });
const call = (path: string, init?: RequestInit, as = host) => app().request(`http://x/api/v1${path}`, { ...init, headers: { host: as, ...init?.headers } });
const json = (path: string, method: string, body: object) => call(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const asStaff = (id: string) => ({ "x-tendline-dev-staff": id });

/** A made-up picture of one colour, with camera data in it. */
async function picture(width: number, height: number, format: "jpeg" | "png" = "jpeg"): Promise<Uint8Array> {
  const p = sharp({ create: { width, height, channels: 3, background: { r: 90, g: 120, b: 150 } } }).withExif({ IFD0: { Make: "Fixture Camera", Copyright: "Synthetic" } });
  return new Uint8Array(await (format === "png" ? p.png() : p.jpeg()).toBuffer());
}

const upload = (path: string, bytes: Uint8Array, headers: Record<string, string> = {}, as = host, fields: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  form.set("file", new File([bytes as Uint8Array<ArrayBuffer>], "photo.jpg"));
  return call(path, { method: "PUT", body: form, headers }, as);
};

/** D-131: the consent an individual's photo is kept with. */
const consent = { consentFrom: "guardian", consentOn: "2026-11-02" };
let owner: string;
let consultant: string;
let clientId: string;
let facilityId: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  const person = async (name: string, roles: string[]) =>
    ((await (await json("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0] })).json()) as StaffDetail).id;
  owner = await person("Owner Photofixture", ["owner"]);
  consultant = await person("Rosalind Photofixture", ["consultant"]);
  const center = ((await (await call("/settings/regional-centers")).json()) as { items: RegionalCenterSummary[] }).items[0]!;
  clientId = ((await (await json("/clients", "POST", { firstName: "Photo", lastName: "Fixture", dob: "2012-05-05", regionalCenterId: center.id, services: ["fbs"] })).json()) as ClientDetail).id;
  const places = (await (await json("/settings/facilities", "POST", { name: "Fixture Oaks Home", type: "group_home", addressLine: "100 Fixture Way", city: "Fresno", zip: "93701" })).json()) as FacilityList;
  facilityId = places.items.find((f) => f.name === "Fixture Oaks Home")!.id;
});
afterAll(async () => {
  await t?.drop();
});

describe("profile photos (PLAT-12)", () => {
  it("PLAT-12 keeps a staff member's photo square, as WebP, without what the camera kept", async () => {
    const res = await upload(`/staff/${consultant}/photo`, await picture(1600, 1200), asStaff(owner));
    expect(res.status).toBe(200);
    const { photoId } = (await res.json()) as PhotoAnswer;
    expect(photoId).toMatch(/^[0-9a-f-]{36}$/);
    expect(((await (await call(`/staff/${consultant}`)).json()) as StaffDetail).photoId).toBe(photoId);

    const file = await call(`/photos/${photoId}`, { headers: asStaff(consultant) });
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("image/webp");
    expect(file.headers.get("cache-control")).toContain("private");
    const meta = await sharp(new Uint8Array(await file.arrayBuffer())).metadata();
    expect([meta.format, meta.width, meta.height, meta.exif]).toEqual(["webp", 512, 512, undefined]);
    // The stored file is named by the photo's ID, never by whose it is.
    expect(storage.keys().filter((k) => k.endsWith(photoId!))).toEqual([expect.stringMatching(/^tenants\/[0-9a-f-]{36}\/photos\/[0-9a-f-]{36}$/)]);
  });

  it("PLAT-12 lets a staff member change their own photo, and only Owner and Operations change someone else's", async () => {
    const mine = await upload("/me/photo", await picture(400, 400, "png"), asStaff(consultant));
    expect(mine.status).toBe(200);
    const { photoId } = (await mine.json()) as PhotoAnswer;
    expect(((await (await call(`/staff/${consultant}`)).json()) as StaffDetail).photoId).toBe(photoId);

    expect((await upload(`/staff/${owner}/photo`, await picture(400, 400), asStaff(consultant))).status).toBe(403);
    expect((await call(`/staff/${owner}/photo`, { method: "DELETE", headers: asStaff(consultant) })).status).toBe(403);

    // A new photo has a new address; the old one is gone.
    const again = (await (await upload("/me/photo", await picture(400, 400), asStaff(consultant))).json()) as PhotoAnswer;
    expect(again.photoId).not.toBe(photoId);
    expect((await call(`/photos/${photoId}`)).status).toBe(404);

    const removed = await call("/me/photo", { method: "DELETE", headers: asStaff(consultant) });
    expect((await removed.json()) as PhotoAnswer).toEqual({ photoId: null });
    expect((await call(`/photos/${again.photoId}`)).status).toBe(404);
  });

  it("PLAT-12 refuses a file that is not a photo, a drawing, and a photo too small to show", async () => {
    const pdf = await upload(`/staff/${owner}/photo`, new TextEncoder().encode("%PDF-1.7 fixture"));
    expect([pdf.status, await message(pdf)]).toEqual([400, expect.stringMatching(/not a photo/)]);
    const svg = await upload(`/staff/${owner}/photo`, new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"></svg>'));
    expect([svg.status, await message(svg)]).toEqual([400, expect.stringMatching(/not a photo/)]);
    const tiny = await upload(`/staff/${owner}/photo`, await picture(64, 64));
    expect([tiny.status, await message(tiny)]).toEqual([400, expect.stringMatching(/at least 128 pixels/)]);
    // Local development has no signed-in person, so there is no "own" photo to change.
    const nobody = await upload("/me/photo", await picture(400, 400));
    expect(nobody.status).toBe(400);
  });

  it("PLAT-12 shows a client's photo only to staff who see the client, and keeps it out of every cache", async () => {
    const res = await upload(`/clients/${clientId}/photo`, await picture(900, 1200), {}, host, consent);
    expect(res.status).toBe(200);
    const { photoId } = (await res.json()) as PhotoAnswer;
    const detail = (await (await call(`/clients/${clientId}`)).json()) as ClientDetail;
    expect(detail.photoId).toBe(photoId);
    expect(detail.photoConsent).toEqual({ from: "guardian", on: "2026-11-02" });
    // D-131: the list's rows carry it too, for the table and the cards.
    const row = ((await (await call("/clients")).json()) as ClientList).items.find((i) => i.id === clientId);
    expect(row?.photoId).toBe(photoId);
    expect(row?.bcbaPhotoId).toBeNull();

    const file = await call(`/photos/${photoId}`);
    expect(file.status).toBe(200);
    expect(file.headers.get("cache-control")).toBe("private, no-store");

    // A consultant who does not work with the client can neither open nor change it.
    expect((await call(`/photos/${photoId}`, { headers: asStaff(consultant) })).status).toBe(404);
    expect((await upload(`/clients/${clientId}/photo`, await picture(400, 400), asStaff(consultant), host, consent)).status).toBe(403);

    // Another agency never reaches it.
    expect((await call(`/photos/${photoId}`, {}, other)).status).toBe(404);

    // The audit log names the client by initials, never a name.
    const log = (await (await call(`/settings/audit?client=${clientId}&size=100`)).json()) as AuditLog;
    const entry = log.items.find((e) => e.entityId === photoId);
    expect(entry?.client?.initials).toBe("P.F.");
  });

  it("PLAT-12 D-131 keeps an individual's photo only with consent on file: who agreed, and a day that has come", async () => {
    const without = await upload(`/clients/${clientId}/photo`, await picture(400, 400));
    expect(without.status).toBe(400);
    expect(await message(without)).toContain("Say who agreed to this photo");
    const someone = await upload(`/clients/${clientId}/photo`, await picture(400, 400), {}, host, { consentFrom: "neighbour", consentOn: "2026-11-02" });
    expect(someone.status).toBe(400);
    const noDay = await upload(`/clients/${clientId}/photo`, await picture(400, 400), {}, host, { consentFrom: "self" });
    expect(await message(noDay)).toContain("The day they agreed");
    const later = await upload(`/clients/${clientId}/photo`, await picture(400, 400), {}, host, { consentFrom: "self", consentOn: "2999-01-01" });
    expect(await message(later)).toBe("The day they agreed can't be after today");
    // A staff member's own photo needs none.
    expect((await upload("/me/photo", await picture(400, 400), asStaff(consultant))).status).toBe(200);
    // The database refuses a client's photo row without consent, whatever the API does.
    const bare = t.owner.db.execute(sql`
      with c as (select tenant_id, gen_random_uuid() as id from app.clients where id = ${clientId})
      insert into app.profile_photos (id, tenant_id, client_id, blob_key, content_type, size_bytes, sha256)
      select c.id, c.tenant_id, ${clientId}, 'tenants/' || c.tenant_id || '/photos/' || c.id, 'image/webp', 1, repeat('a', 64) from c`);
    await expect(bare).rejects.toThrow();
    await bare.catch((e: { cause?: { constraint_name?: string } }) => expect(e.cause?.constraint_name).toBe("profile_photos_consent"));
  });

  it("PLAT-12 keeps a facility's photo, for those who change settings", async () => {
    const res = await upload(`/settings/facilities/${facilityId}/photo`, await picture(1200, 800));
    expect(res.status).toBe(200);
    const { photoId } = (await res.json()) as PhotoAnswer;
    const list = (await (await call("/settings/facilities")).json()) as FacilityList;
    expect(list.items.find((f) => f.id === facilityId)?.photoId).toBe(photoId);
    expect((await upload(`/settings/facilities/${facilityId}/photo`, await picture(400, 400), asStaff(consultant))).status).toBe(403);
    expect((await call(`/photos/${photoId}`, { headers: asStaff(consultant) })).status).toBe(200);
    // VISIT-17 D-131: the Community partners list's rows carry it too, for the table and the cards.
    const partners = (await (await call("/partners")).json()) as PartnerPlaces;
    expect(partners.items.find((p) => p.id === facilityId)?.photoId).toBe(photoId);
  });

  it("STAFF-01 D-131 sends each staff row's photo and its supervisor's, for the list and the cards", async () => {
    expect((await json(`/staff/${consultant}`, "PATCH", { supervisorId: owner })).status).toBe(200);
    const res = await upload(`/staff/${owner}/photo`, await picture(400, 400));
    expect(res.status).toBe(200);
    const { photoId } = (await res.json()) as PhotoAnswer;
    const rows = ((await (await call("/staff?page=1")).json()) as StaffList).items;
    const mine = rows.find((s) => s.id === consultant);
    expect(mine?.supervisor?.id).toBe(owner);
    expect(mine?.supervisorPhotoId).toBe(photoId);
    // Someone with no supervisor has no supervisor photo.
    expect(rows.find((s) => s.id === owner)).toMatchObject({ photoId, supervisor: null, supervisorPhotoId: null });
  });
});
