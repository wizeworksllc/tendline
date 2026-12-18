// WEB-08: the images an agency uploads for its website: what is accepted,
// where each one goes, and that one agency never reaches another's.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { getMailBranding, importTenants, resolveTenant, siteImages, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage, siteImageKey } from "@tendline/adapter-storage";
import type { Branding, PublicSite, SiteImage, StaffDetail, WebsiteTeamMember } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { documentArt, readImage, slotProblem } from "../src/site-images.ts";
import { Invalid } from "../src/parse.ts";

let t: TestDatabase;
const storage = memoryStorage();
const staff = "app.demo.localhost";
const site = "demo.localhost";
const otherSite = "tk.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage });
const call = (path: string, host: string, init?: RequestInit) => app().request(`http://x/api/v1${path}`, { ...init, headers: { host, ...init?.headers } });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

/** A PNG's signature and header: enough to read its size. */
function png(width: number, height: number): Uint8Array {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const v = new DataView(b.buffer);
  v.setUint32(16, width);
  v.setUint32(20, height);
  return b;
}

/** A JPEG with one header block before its frame. */
function jpeg(width: number, height: number): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ]);
}

/** An extended WebP: its size is in the VP8X chunk. */
function webp(width: number, height: number): Uint8Array {
  const b = new Uint8Array(32);
  b.set(new TextEncoder().encode("RIFF"), 0);
  b.set(new TextEncoder().encode("WEBPVP8X"), 8);
  const w = width - 1;
  const h = height - 1;
  b.set([w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff, h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff], 24);
  return b;
}

/** A real picture of one color, which the API can decode. */
async function picture(width: number, height: number, format: "jpeg" | "png" = "jpeg", exif?: Record<string, Record<string, string>>): Promise<Uint8Array> {
  let p = sharp({ create: { width, height, channels: 3, background: { r: 120, g: 140, b: 160 } } });
  if (exif) p = p.withExif(exif);
  return new Uint8Array(await (format === "png" ? p.png() : p.jpeg()).toBuffer());
}

const svg = (body: string, attrs = 'viewBox="0 0 64 64"') => new TextEncoder().encode(`<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`);

const put = (slot: string, bytes: Uint8Array, fields: Record<string, string> = {}, host = staff) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  form.set("file", new File([bytes as Uint8Array<ArrayBuffer>], "upload.bin"));
  return call(`/settings/website/images/${slot}`, host, { method: "PUT", body: form });
};
const imagesOf = async (res: Response) => ((await res.json()) as { images: SiteImage[] }).images;
const PHOTO = { altEn: "Two staff members at a table", altEs: "Dos miembros del personal en una mesa", consent: "1" };

let tenantId: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, staff))!.tenantId;
});
afterAll(async () => {
  await t?.drop();
});

describe("reading an image (WEB-08)", () => {
  it("WEB-08 reads the type and size from the bytes of a PNG, JPEG, WebP and SVG", () => {
    expect(readImage(png(1600, 1200))).toEqual({ contentType: "image/png", width: 1600, height: 1200 });
    expect(readImage(jpeg(2000, 1500))).toEqual({ contentType: "image/jpeg", width: 2000, height: 1500 });
    expect(readImage(webp(1800, 1350))).toEqual({ contentType: "image/webp", width: 1800, height: 1350 });
    expect(readImage(svg("<circle r='4'/>"))).toEqual({ contentType: "image/svg+xml", width: 64, height: 64 });
    expect(readImage(svg("", 'width="240px" height="60"'))).toEqual({ contentType: "image/svg+xml", width: 240, height: 60 });
    expect(readImage(svg(""))?.contentType).toBe("image/svg+xml");
  });

  it("WEB-08 refuses a file that is not an image, and a drawing with anything active in it", () => {
    expect(readImage(new TextEncoder().encode("%PDF-1.7"))).toBeNull();
    expect(readImage(new TextEncoder().encode("<html><svg></svg></html>"))).toBeNull();
    for (const body of [
      "<script>alert(1)</script>",
      '<rect onload="alert(1)"/>',
      '<a href="javascript:alert(1)"><rect/></a>',
      '<image href="https://elsewhere.example.test/x.png"/>',
      "<foreignObject><div/></foreignObject>",
      "<style>@import url(https://elsewhere.example.test/a.css);</style>",
    ]) {
      expect(() => readImage(svg(body)), body).toThrow(Invalid);
    }
    // A gradient used inside the drawing is fine.
    expect(readImage(svg('<defs><linearGradient id="g"/></defs><rect fill="url(#g)"/><use href="#g"/>'))?.contentType).toBe("image/svg+xml");
  });

  it("WEB-08 checks the shape and size each place needs", () => {
    const facts = (contentType: "image/png" | "image/svg+xml" | "image/jpeg", width: number, height: number) => ({ contentType, width, height });
    expect(slotProblem("icon", facts("image/png", 512, 512), 1000)).toBeNull();
    expect(slotProblem("icon", facts("image/png", 600, 200), 1000)).toMatch(/An icon is square/);
    expect(slotProblem("icon", facts("image/png", 64, 64), 1000)).toMatch(/at least 128 pixels/);
    expect(slotProblem("icon", facts("image/svg+xml", 16, 16), 1000)).toBeNull();
    expect(slotProblem("logo", facts("image/svg+xml", 64, 64), 1000)).toMatch(/wider than it is tall/);
    expect(slotProblem("wordmark", facts("image/png", 400, 30), 1000)).toMatch(/too small/);
    expect(slotProblem("logo", facts("image/png", 800, 200), 3 * 1024 * 1024)).toMatch(/2 MB/);
    expect(slotProblem("hero", facts("image/svg+xml", 2000, 1600), 1000)).toMatch(/JPEG, PNG or WebP/);
    expect(slotProblem("hero", facts("image/jpeg", 800, 600), 1000)).toMatch(/at least 1200 pixels wide/);
    expect(slotProblem("hero", facts("image/jpeg", 9000, 6000), 1000)).toMatch(/too large/);
    expect(slotProblem("service_fbs", facts("image/jpeg", 1600, 1200), 1000)).toBeNull();
  });
});

describe("uploading website images (WEB-08)", () => {
  it("WEB-08 keeps one image per place, shows it on the website, and replaces it with a new address", async () => {
    const first = await put("icon", svg("<circle r='4'/>"));
    expect(first.status).toBe(200);
    const [icon] = await imagesOf(first);
    expect(icon).toMatchObject({ slot: "icon", contentType: "image/svg+xml", width: 64, height: 64, alt: null });
    expect(icon!.src).toMatch(/^\/media\/[0-9a-f-]{36}$/);

    const publicSite = (await (await call("/public/site", site)).json()) as PublicSite;
    expect(publicSite.website.images).toEqual([icon]);

    const file = await call(`/public${icon!.src}`, site);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("image/svg+xml");
    expect(file.headers.get("cache-control")).toContain("immutable");
    expect(file.headers.get("content-security-policy")).toContain("sandbox");
    expect(file.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await file.text()).toContain("<circle");

    // Replacing: a new address, and the old one is gone.
    const [replaced] = await imagesOf(await put("icon", await picture(256, 256, "png")));
    expect(replaced!.src).not.toBe(icon!.src);
    // A picture is saved again as WebP.
    expect(replaced).toMatchObject({ contentType: "image/webp", width: 256, height: 256 });
    expect((await call(`/public${icon!.src}`, site)).status).toBe(404);
    expect((await call(`/public${replaced!.src}`, site)).status).toBe(200);
  });

  it("WEB-08 never sends one agency's image to another agency's website", async () => {
    const [icon] = await imagesOf(await put("icon", await picture(256, 256, "png")));
    expect((await call(`/public${icon!.src}`, otherSite)).status).toBe(404);
    const other = (await (await call("/public/site", otherSite)).json()) as PublicSite;
    expect(other.website.images).toEqual([]);
  });

  it("TEN-03 WEB-08 every app's branding carries the agency's uploaded logo, icon and wordmark, and its sign-in page can load them", async () => {
    const [logo] = (await imagesOf(await put("logo", await picture(800, 200, "png")))).filter((i) => i.slot === "logo");
    const [wordmark] = (await imagesOf(await put("wordmark", await picture(800, 160, "png")))).filter((i) => i.slot === "wordmark");
    const icon = (await imagesOf(await call("/settings/website", staff))).find((i) => i.slot === "icon")!;
    const portal = "portal.demo.localhost";
    for (const host of [staff, portal, "field.demo.localhost", site]) {
      const branding = (await (await call("/branding", host)).json()) as Branding;
      expect(branding).toMatchObject({ logoLight: logo!.src, mark: icon.src, wordmarkLight: wordmark!.src, logoDark: null, wordmarkDark: null });
    }
    // The icon above is a picture, so a phone's home screen can take it.
    expect(((await (await call("/branding", portal)).json()) as Branding).homeScreenIcon).toBe(icon.src);
    // Signed out, on the family portal's own address.
    expect((await call(`/public${logo!.src}`, portal)).status).toBe(200);
    // Another agency keeps its own.
    expect(((await (await call("/branding", otherSite)).json()) as Branding).logoLight).toBeNull();

    // Removed: the branding no longer names it.
    await call("/settings/website/images/logo", staff, { method: "DELETE" });
    await call("/settings/website/images/wordmark", staff, { method: "DELETE" });
    expect(((await (await call("/branding", portal)).json()) as Branding).logoLight).toBeNull();
  });

  it("PLAT-10 WEB-08 a brand image has a PNG copy for email, and the agency's email branding gives its full address", async () => {
    const portal = "portal.demo.localhost";
    // A drawing: mail clients show none, so the copy is drawn into a PNG, 128 pixels tall at most.
    const [logo] = (await imagesOf(await put("logo_dark", svg("<rect width='200' height='50' fill='#fff'/>", 'viewBox="0 0 200 50"')))).filter((i) => i.slot === "logo_dark");
    const copy = await call(`/public${logo!.src}?as=email`, portal);
    expect(copy.status).toBe(200);
    expect(copy.headers.get("content-type")).toBe("image/png");
    const facts = await sharp(new Uint8Array(await copy.arrayBuffer())).metadata();
    expect([facts.format, facts.height]).toEqual(["png", 128]);
    // The drawing keeps its shape, four times as wide as it is tall, give or take the rounding of its edge.
    expect(Math.abs(facts.width! - 512)).toBeLessThanOrEqual(4);

    const mail = await getMailBranding(t.app.db, portal);
    expect(mail!.emailImages.logo_dark).toEqual({ src: `https://${portal}${logo!.src}?as=email`, width: 200, height: 50 });

    // Uploaded before email copies were kept: made the first time it is asked for.
    const id = randomUUID();
    const blobKey = siteImageKey(tenantId, id);
    const old = await picture(600, 100, "png");
    await storage.put(blobKey, old, "image/png");
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.insert(siteImages).values({ id, tenantId, slot: "wordmark_dark", blobKey, contentType: "image/png", sizeBytes: old.byteLength, sha256: "0".repeat(64), width: 600, height: 100 }),
    );
    const made = await call(`/public/media/${id}?as=email`, portal);
    expect(made.headers.get("content-type")).toBe("image/png");
    expect((await sharp(new Uint8Array(await made.arrayBuffer())).metadata()).height).toBe(100);

    // A photo has no email copy.
    const [hero] = (await imagesOf(await put("hero", await picture(1600, 1200), PHOTO))).filter((i) => i.slot === "hero");
    expect((await call(`/public${hero!.src}?as=email`, portal)).status).toBe(404);
    await call("/settings/website/images/hero", staff, { method: "DELETE" });
    await call("/settings/website/images/logo_dark", staff, { method: "DELETE" });
    await call("/settings/website/images/wordmark_dark", staff, { method: "DELETE" });
  });

  it("TEN-03 WEB-08 a PDF gets the agency's logo, icon and wordmark for light backgrounds as PNGs, and nothing when none is uploaded", async () => {
    const art = () => withTenant(t.app.db, { tenantId }, (tx) => documentArt(tx, storage));
    const before = await art();
    expect(before.logo).toBeUndefined();
    expect(before.wordmark).toBeUndefined();

    await put("logo", svg("<rect width='200' height='50'/>", 'viewBox="0 0 200 50"'));
    await put("logo_dark", await picture(800, 200, "png"));
    const after = await art();
    const facts = await sharp(after.logo!).metadata();
    expect([facts.format, facts.height]).toEqual(["png", 128]);
    // Paper is light: the dark-background logo stays off it.
    expect(Object.keys(after).sort()).toEqual(before.icon ? ["icon", "logo"] : ["logo"]);

    await call("/settings/website/images/logo", staff, { method: "DELETE" });
    await call("/settings/website/images/logo_dark", staff, { method: "DELETE" });
    expect((await art()).logo).toBeUndefined();
    // TEN-03: the agency's colour rides along for the titles.
    expect((await withTenant(t.app.db, { tenantId }, (tx) => documentArt(tx, storage, "#0F766E"))).primary).toBe("#0F766E");
  });

  it("WEB-08 asks for a photo's description in both languages and the client consent check", async () => {
    const photo = await picture(2400, 1920, "jpeg", { IFD0: { Make: "Example Camera", Copyright: "Made up" } });
    expect(await message(await put("hero", photo, { altEn: "Staff at a table", consent: "1" }))).toBe("Describe the photo in Spanish, in 200 characters or fewer");
    expect(await message(await put("hero", photo, { altEn: "Staff at a table", altEs: "Personal en una mesa" }))).toBe(
      "Confirm you may use this photo, and that it shows no individual or you have their written consent",
    );
    expect(await message(await put("hero", svg("<rect/>"), PHOTO))).toBe("A photo must be a JPEG, PNG or WebP picture");
    expect(await message(await put("hero", new TextEncoder().encode("%PDF-1.7"), PHOTO))).toMatch(/^This file is not a photo/);
    expect(await message(await put("hero", svg("<script/>"), PHOTO))).toMatch(/^This drawing has scripts/);

    const images = await imagesOf(await put("hero", photo, PHOTO));
    const hero = images.find((i) => i.slot === "hero")!;
    // Kept at most 1920 wide, as WebP, in the same shape.
    expect(hero).toMatchObject({ contentType: "image/webp", width: 1920, height: 1536, alt: { en: PHOTO.altEn, es: PHOTO.altEs } });
    // Brand images first, then photos.
    expect(images.map((i) => i.slot)).toEqual(["icon", "hero"]);

    const full = new Uint8Array(await (await call(`/public${hero.src}`, site)).arrayBuffer());
    const fullFacts = await sharp(full).metadata();
    expect([fullFacts.format, fullFacts.width, fullFacts.exif]).toEqual(["webp", 1920, undefined]);
    for (const w of [640, 1280]) {
      const res = await call(`/public${hero.src}?w=${w}`, site);
      expect(res.headers.get("content-type")).toBe("image/webp");
      expect((await sharp(new Uint8Array(await res.arrayBuffer())).metadata()).width).toBe(w);
    }
    // A width it is not kept at gets the photo itself.
    expect((await sharp(new Uint8Array(await (await call(`/public${hero.src}?w=900`, site)).arrayBuffer())).metadata()).width).toBe(1920);
  });

  it("WEB-08 refuses a picture that will not decode", async () => {
    expect(await message(await put("service_fbs", jpeg(1600, 1200), PHOTO))).toBe("This picture could not be read. Save it again as a JPEG or PNG, and upload it again.");
  });

  it("WEB-08 refuses a place that does not exist, and removes an image with an audit entry", async () => {
    expect((await put("banner", await picture(800, 200, "png"))).status).toBe(404);
    const removed = await call("/settings/website/images/hero", staff, { method: "DELETE" });
    expect(removed.status).toBe(200);
    expect((await imagesOf(removed)).map((i) => i.slot)).toEqual(["icon"]);
    const audits = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string; detail: Record<string, unknown> }>(sql`select action, detail from app.audit_events where entity = 'site_image' order by at, id`),
    );
    expect(audits.at(-1)).toMatchObject({ action: "update", detail: { slot: "hero", removed: true } });
    expect(audits.some((a) => a.detail.slot === "icon" && a.detail.uploaded === "image/svg+xml")).toBe(true);
  });

  it("PLAT-01 TEN-03 the sign-in photo is a photo in its own place, and every app's branding carries it with its description", async () => {
    const signIn = async (host: string) => ((await (await call("/branding", host)).json()) as Branding).signIn.photo;
    expect(await signIn(staff)).toBeNull();
    expect(await message(await put("sign_in", await picture(1600, 1200), { altEn: "Staff at a table", consent: "1" }))).toBe("Describe the photo in Spanish, in 200 characters or fewer");
    const images = await imagesOf(await put("sign_in", await picture(1600, 1200), PHOTO));
    const kept = images.find((i) => i.slot === "sign_in")!;
    for (const host of [staff, "field.demo.localhost", "portal.demo.localhost"]) {
      expect(await signIn(host)).toEqual({ src: kept.src, width: 1600, height: 1200, alt: { en: PHOTO.altEn, es: PHOTO.altEs } });
    }
    // Signed out, so the sign-in page can load it.
    expect((await call(`/public${kept.src}`, "portal.demo.localhost")).status).toBe(200);
    // Another agency's sign-in page shows its own, here none.
    expect(await signIn("app.tk.localhost")).toBeNull();
    expect((await call("/settings/website/images/sign_in", staff, { method: "DELETE" })).status).toBe(200);
    expect(await signIn(staff)).toBeNull();
  });
});

describe("the team on the website (WEB-09)", () => {
  const json = (path: string, method: string, body: unknown) => call(path, staff, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const teamOf = async (res: Response) => ((await res.json()) as { team: WebsiteTeamMember[] }).team;
  const person = async (name: string) =>
    ((await (await json("/staff", "POST", { name, email: `${name.toLowerCase().replace(/\s+/g, ".")}@demo.example.test`, roles: ["consultant"], title: "Consultant" })).json()) as StaffDetail).id;
  const portrait = (staffId: string, bytes: Uint8Array, consent = true) => {
    const form = new FormData();
    if (consent) form.set("consent", "1");
    form.set("file", new File([bytes as Uint8Array<ArrayBuffer>], "portrait.jpg"));
    return call(`/settings/website/team/${staffId}/portrait`, staff, { method: "PUT", body: form });
  };
  const TITLE = { en: "BCBA, clinical director", es: "BCBA, directora clínica" };

  it("WEB-09 shows active staff in the agency's order with a title in both languages and a square portrait", async () => {
    const ana = await person("Ana Fixture");
    const ben = await person("Ben Fixture");
    expect(await message(await json(`/settings/website/team/${ana}`, "PUT", { title: { en: "BCBA", es: "" }, position: 1 }))).toBe(
      "Enter the public title in English and in Spanish, or clear both",
    );
    expect(await message(await json(`/settings/website/team/${ana}`, "PUT", { title: { en: "", es: "" } }))).toBe("Enter the public title in English and in Spanish");
    expect((await json(`/settings/website/team/${ana}`, "PUT", { title: TITLE, position: 100 })).status).toBe(400);

    await json(`/settings/website/team/${ben}`, "PUT", { title: { en: "Behavior consultant", es: "Consultor de conducta" }, position: 2 });
    const team = await teamOf(await json(`/settings/website/team/${ana}`, "PUT", { title: TITLE, position: 1 }));
    expect(team.map((m) => [m.name, m.position, m.portrait])).toEqual([["Ana Fixture", 1, null], ["Ben Fixture", 2, null]]);

    // A portrait needs the person's agreement, and is cut square at 800.
    expect(await message(await portrait(ana, await picture(1200, 1600), false))).toBe("Confirm this person agreed to show their photo and name on the website");
    expect(await message(await portrait(ana, await picture(300, 300)))).toMatch(/at least 400 pixels/);
    const withPortrait = await teamOf(await portrait(ana, await picture(1200, 1600)));
    expect(withPortrait[0]!.portrait).toMatchObject({ slot: "portrait", contentType: "image/webp", width: 800, height: 800, alt: null });

    // The website shows the same, and the portrait is not one of the place images.
    const publicSite = (await (await call("/public/site", site)).json()) as PublicSite;
    expect(publicSite.website.team.map((m) => m.name)).toEqual(["Ana Fixture", "Ben Fixture"]);
    expect(publicSite.website.images.some((i) => i.slot === "portrait")).toBe(false);
    expect((await call(`/public${withPortrait[0]!.portrait!.src}`, site)).status).toBe(200);
    expect((await call(`/public${withPortrait[0]!.portrait!.src}`, otherSite)).status).toBe(404);

    // Made inactive: off the website. Taken off: the portrait goes too.
    await json(`/staff/${ben}`, "PATCH", { active: false });
    expect((await teamOf(await json(`/settings/website/team/${ana}`, "PUT", { title: TITLE, position: 1 }))).map((m) => m.name)).toEqual(["Ana Fixture"]);
    expect(await message(await json(`/settings/website/team/${ben}`, "PUT", { title: TITLE }))).toBe("Only active staff can be shown on the website");
    expect(await teamOf(await call(`/settings/website/team/${ana}`, staff, { method: "DELETE" }))).toEqual([]);
    expect((await call(`/public${withPortrait[0]!.portrait!.src}`, site)).status).toBe(404);
    expect((await portrait(ana, await picture(1200, 1600))).status).toBe(404);
  });

  it("WEB-09 never shows one agency's staff on another agency's website", async () => {
    const other = (await (await call("/public/site", otherSite)).json()) as PublicSite;
    expect(other.website.team).toEqual([]);
    expect((await json(`/settings/website/team/${await person("Cara Fixture")}`, "PUT", { title: TITLE })).status).toBe(200);
    // The same ID from another agency's staff app finds no one.
    const id = (await (await call("/public/site", site)).json() as PublicSite).website.team[0]!.staffId;
    expect((await call(`/settings/website/team/${id}`, "app.tk.localhost", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: TITLE }) })).status).toBe(404);
  });
});
