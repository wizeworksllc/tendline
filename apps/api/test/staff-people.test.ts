// STAFF-05 staff documents, STAFF-06 onboarding and offboarding lists, STAFF-07
// the staff directory: who sees what, and what each keeps. Synthetic people and
// made-up files only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { importTenants } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage } from "@tendline/adapter-storage";
import type { AuditLog, ChecklistSteps, Directory, StaffChecklists, StaffDetail, StaffDocuments } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const storage = memoryStorage();
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage });
const call = (path: string, init?: RequestInit, as = host) => app().request(`http://x/api/v1${path}`, { ...init, headers: { host: as, ...init?.headers } });
const json = (path: string, method: string, body: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const asStaff = (id: string) => ({ "x-tendline-dev-staff": id });
const PDF = new TextEncoder().encode("%PDF-1.4\n% synthetic offer letter\n%%EOF\n");

const upload = (staffId: string, fields: Record<string, string>, bytes: Uint8Array = PDF, headers: Record<string, string> = {}) => {
  const form = new FormData();
  form.set("file", new File([bytes as Uint8Array<ArrayBuffer>], "Offer letter (signed).pdf"));
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return call(`/staff/${staffId}/documents`, { method: "POST", body: form, headers });
};

let owner: string;
let ops: string;
let consultant: string;
let bcba: string;

const person = async (name: string, roles: string[], extra: object = {}) =>
  ((await (await json("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0], ...extra })).json()) as StaffDetail).id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  owner = await person("Owner Peoplefixture", ["owner"]);
  ops = await person("Opal Peoplefixture", ["operations"]);
  bcba = await person("Bea Peoplefixture", ["bcba"], { region: "North", phone: "(559) 555-0101" });
  consultant = await person("Cole Peoplefixture", ["consultant"], { region: "South", phone: "(559) 555-0102", supervisorId: bcba });
});
afterAll(async () => {
  await t?.drop();
});

describe("staff documents (STAFF-05)", () => {
  it("STAFF-05 the office uploads a file with a kind and an expiry; the person sees their own and no one else's", async () => {
    const res = await upload(consultant, { title: "Driver license", kind: "id", expiresOn: "2030-04-01" }, PDF, asStaff(ops));
    expect(res.status).toBe(201);
    const { items } = (await res.json()) as StaffDocuments;
    expect(items).toMatchObject([{ title: "Driver license", kind: "id", contentType: "application/pdf", expiresOn: "2030-04-01", fileName: "Offer letter (signed).pdf" }]);
    expect(items[0]!.daysLeft).toBeGreaterThan(0);
    // The key is IDs only.
    expect(storage.keys().find((k) => k.endsWith(items[0]!.id))).toMatch(/^tenants\/[0-9a-f-]{36}\/staff\/[0-9a-f-]{36}\/documents\/[0-9a-f-]{36}$/);

    // The person reads their own list and opens the file.
    const mine = (await (await call("/me/documents", { headers: asStaff(consultant) })).json()) as StaffDocuments;
    expect(mine.items.map((d) => d.id)).toEqual([items[0]!.id]);
    const file = await call(`/staff-documents/${items[0]!.id}/file`, { headers: asStaff(consultant) });
    expect([file.status, file.headers.get("cache-control")]).toEqual([200, "private, no-store"]);

    // Their supervisor sees the staff record, not the files.
    expect((await call(`/staff/${consultant}/documents`, { headers: asStaff(bcba) })).status).toBe(403);
    expect((await call(`/staff-documents/${items[0]!.id}/file`, { headers: asStaff(bcba) })).status).toBe(404);
    expect(((await (await call("/me/documents", { headers: asStaff(bcba) })).json()) as StaffDocuments).items).toEqual([]);
    // Nobody but the office uploads, renames or removes, even on their own record.
    expect((await upload(consultant, { title: "Mine", kind: "other" }, PDF, asStaff(consultant))).status).toBe(403);
    expect((await json(`/staff-documents/${items[0]!.id}`, "PATCH", { title: "Changed" }, asStaff(consultant))).status).toBe(403);
    expect((await call(`/staff-documents/${items[0]!.id}/archive`, { method: "POST", headers: asStaff(consultant) })).status).toBe(403);
  });

  it("STAFF-05 refuses a file that is not a PDF or a photo, and archives a removed file", async () => {
    const bad = await upload(consultant, { title: "Script", kind: "other" }, new TextEncoder().encode("<script>alert(1)</script>"), asStaff(owner));
    expect(bad.status).toBe(400);
    expect(await message(bad)).toContain("not a PDF or a photo");

    const made = (await (await upload(bcba, { title: "BACB certificate", kind: "certificate" }, PDF, asStaff(owner))).json()) as StaffDocuments;
    const id = made.items[0]!.id;
    const changed = (await (await json(`/staff-documents/${id}`, "PATCH", { expiresOn: "2027-01-31", kind: "license" }, asStaff(owner))).json()) as StaffDocuments;
    expect(changed.items[0]).toMatchObject({ kind: "license", expiresOn: "2027-01-31" });
    const list = (await (await call(`/staff/${bcba}/documents`, { headers: asStaff(ops) })).json()) as StaffDocuments;
    expect(list.items.map((d) => d.id)).toEqual([id]);
    const impact = (await (await call(`/staff-documents/${id}/impact`, { headers: asStaff(owner) })).json()) as { lines: { result: string }[] };
    expect(impact.lines[0]!.result).toBe("BACB certificate leaves the record");
    const gone = (await (await call(`/staff-documents/${id}/archive`, { method: "POST", headers: asStaff(owner) })).json()) as StaffDocuments;
    expect(gone.items).toEqual([]);
    expect((await call(`/staff-documents/${id}/file`, { headers: asStaff(owner) })).status).toBe(404);

    // Each upload and open is in the audit log, by the person's name.
    const log = (await (await call(`/settings/audit?staff=${owner}&size=100`, { headers: asStaff(owner) })).json()) as AuditLog;
    expect(log.items.filter((e) => e.entity === "staff_document").map((e) => e.name)).toContain("Bea Peoplefixture");
  });
});

describe("onboarding and offboarding (STAFF-06)", () => {
  it("STAFF-06 a new staff member gets the onboarding steps; the person ticks their own, the office the rest, and who and when are kept", async () => {
    const add = (list: string, title: string, who: string) => json("/settings/checklists", "POST", { list, title, who }, asStaff(ops));
    await add("onboarding", "Sign the offer letter", "person");
    await add("onboarding", "Order a badge", "office");
    await add("offboarding", "Return the badge", "person");
    const steps = (await (await add("offboarding", "Turn off sign-in", "office")).json()) as ChecklistSteps;
    expect(steps.onboarding.map((s) => s.title)).toEqual(["Sign the offer letter", "Order a badge"]);
    // Only the office keeps the steps.
    expect((await json("/settings/checklists", "POST", { list: "onboarding", title: "Mine", who: "office" }, asStaff(consultant))).status).toBe(403);

    const hire = await person("Nova Peoplefixture", ["consultant"]);
    const mine = (await (await call("/me/checklists", { headers: asStaff(hire) })).json()) as StaffChecklists;
    expect(mine.lists.map((l) => l.list)).toEqual(["onboarding"]);
    const [sign, badge] = mine.lists[0]!.items;
    expect([sign!.canTick, badge!.canTick]).toEqual([true, false]);

    const ticked = (await (await json(`/checklist-items/${sign!.id}/tick`, "POST", { done: true }, asStaff(hire))).json()) as StaffChecklists;
    expect(ticked.lists[0]!.items[0]!.done?.by?.name).toBe("Nova Peoplefixture");
    expect(ticked.lists[0]!.done).toBe(1);
    expect((await json(`/checklist-items/${badge!.id}/tick`, "POST", { done: true }, asStaff(hire))).status).toBe(400);
    // Another staff member can't see or tick it.
    expect((await json(`/checklist-items/${sign!.id}/tick`, "POST", { done: false }, asStaff(consultant))).status).toBe(404);
    const office = (await (await json(`/checklist-items/${badge!.id}/tick`, "POST", { done: true }, asStaff(ops))).json()) as StaffChecklists;
    expect(office.lists[0]!.items[1]!.done?.by?.name).toBe("Opal Peoplefixture");

    // A step changed later leaves the list already given as it was.
    await json(`/settings/checklists/${steps.onboarding[0]!.id}`, "PUT", { title: "Sign and return the offer letter", who: "person" }, asStaff(ops));
    const after = (await (await call(`/staff/${hire}/checklists`, { headers: asStaff(ops) })).json()) as StaffChecklists;
    expect(after.lists[0]!.items[0]!.title).toBe("Sign the offer letter");
    expect(after.canGive).toEqual([]);
  });

  it("STAFF-06 a last day starts offboarding (D-59); taking it back before anything is ticked takes the list back", async () => {
    const leaver = await person("Lane Peoplefixture", ["consultant"]);
    const lastDay = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
    await json(`/staff/${leaver}`, "PATCH", { leavesOn: lastDay }, asStaff(ops));
    let lists = (await (await call(`/staff/${leaver}/checklists`, { headers: asStaff(ops) })).json()) as StaffChecklists;
    expect(lists.lists.map((l) => l.list)).toEqual(["onboarding", "offboarding"]);
    expect(lists.lists[1]!.items.map((i) => i.title)).toEqual(["Return the badge", "Turn off sign-in"]);

    await json(`/staff/${leaver}`, "PATCH", { leavesOn: null }, asStaff(ops));
    lists = (await (await call(`/staff/${leaver}/checklists`, { headers: asStaff(ops) })).json()) as StaffChecklists;
    expect(lists.lists.map((l) => l.list)).toEqual(["onboarding"]);
    // Offboarding can't be given by hand before there is a last day.
    expect(lists.canGive).toEqual([]);
    expect((await call(`/staff/${leaver}/checklists/offboarding`, { method: "POST", headers: asStaff(ops) })).status).toBe(400);

    // Someone who started before the list was kept gets it by hand.
    const steps = (await (await call("/settings/checklists", { headers: asStaff(ops) })).json()) as ChecklistSteps;
    await json("/settings/checklists", "POST", { list: "onboarding", title: "Read the handbook", who: "person" }, asStaff(ops));
    const before = (await (await call(`/staff/${leaver}/checklists`, { headers: asStaff(ops) })).json()) as StaffChecklists;
    expect(before.canGive).toEqual(["onboarding"]);
    const given = (await (await call(`/staff/${leaver}/checklists/onboarding`, { method: "POST", headers: asStaff(ops) })).json()) as StaffChecklists;
    expect(given.lists[0]!.items).toHaveLength(steps.onboarding.length + 1);
    // The office moves a step up, and takes one off.
    const now = (await (await call("/settings/checklists", { headers: asStaff(ops) })).json()) as ChecklistSteps;
    const handbook = now.onboarding.at(-1)!;
    const moved = (await (await json(`/settings/checklists/${handbook.id}/move`, "POST", { by: -1 }, asStaff(ops))).json()) as ChecklistSteps;
    expect(moved.onboarding.at(-2)!.id).toBe(handbook.id);
    const fewer = (await (await call(`/settings/checklists/${handbook.id}/archive`, { method: "POST", headers: asStaff(ops) })).json()) as ChecklistSteps;
    expect(fewer.onboarding.map((s) => s.id)).not.toContain(handbook.id);
    // The office's lists are not for anyone else.
    expect((await call(`/staff/${leaver}/checklists`, { headers: asStaff(bcba) })).status).toBe(403);
  });
});

describe("staff directory (STAFF-07)", () => {
  it("STAFF-07 every role finds active colleagues by name, with work phone and email, and nothing more", async () => {
    const res = await call("/directory?q=peoplefixture", { headers: asStaff(consultant) });
    expect(res.status).toBe(200);
    const dir = (await res.json()) as Directory;
    const bea = dir.items.find((p) => p.name === "Bea Peoplefixture")!;
    expect(Object.keys(bea).sort()).toEqual(["email", "id", "name", "phone", "photoId", "region", "title"]);
    expect(bea).toMatchObject({ region: "North", phone: "(559) 555-0101", email: "bea.peoplefixture@demo.example.test" });
    expect(dir.regions).toEqual(expect.arrayContaining(["North", "South"]));

    const south = (await (await call("/directory?region=South", { headers: asStaff(bcba) })).json()) as Directory;
    expect(south.items.map((p) => p.name)).toEqual(["Cole Peoplefixture"]);

    // Someone who has left is not listed.
    const gone = await person("Gone Peoplefixture", ["consultant"]);
    await json(`/staff/${gone}`, "PATCH", { active: false }, asStaff(ops));
    const after = (await (await call("/directory?q=Gone", { headers: asStaff(consultant) })).json()) as Directory;
    expect(after.items).toEqual([]);
  });
});
