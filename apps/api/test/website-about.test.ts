import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { importTenants } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { PublicSite, WebsiteSettings } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const staff = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const patch = (body: unknown, host = staff) => call("/settings/website/about", host, { method: "PATCH", body: JSON.stringify(body) });
const about = async (host = staff) => ((await (await call("/settings/website", host)).json()) as WebsiteSettings).about;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
});
afterAll(async () => {
  await t?.drop();
});

describe("about page (WEB-14)", () => {
  it("WEB-14 starts every agency with an empty about page", async () => {
    expect(await about()).toEqual({ intro: null, story: null, mission: null, values: [], different: [] });
  });

  it("WEB-14 keeps the story, mission, values and differences in both languages, one part at a time", async () => {
    const res = await patch({
      intro: { en: " A behavior and crisis team in the Central Valley. ", es: "Un equipo de conducta y crisis en el Valle Central." },
      story: { en: "Two consultants started it.\n\nNow we are twelve.", es: "Lo empezaron dos consultoras.\n\nAhora somos doce." },
    });
    expect(res.status).toBe(200);
    await patch({ mission: { en: "Help people stay where they live.", es: "Ayudar a las personas a quedarse donde viven." } });
    await patch({
      values: [
        { title: { en: "Respect", es: "Respeto" }, body: { en: "We listen first.", es: "Primero escuchamos." } },
        { title: { en: "", es: "" }, body: { en: "", es: "" } },
        { title: { en: "Honesty", es: "Honestidad" }, body: null },
      ],
      different: [{ title: { en: "Answered day and night", es: "Atendemos de día y de noche" } }],
    });
    expect(await about()).toEqual({
      intro: { en: "A behavior and crisis team in the Central Valley.", es: "Un equipo de conducta y crisis en el Valle Central." },
      story: { en: "Two consultants started it.\n\nNow we are twelve.", es: "Lo empezaron dos consultoras.\n\nAhora somos doce." },
      mission: { en: "Help people stay where they live.", es: "Ayudar a las personas a quedarse donde viven." },
      // A row left blank is dropped.
      values: [
        { title: { en: "Respect", es: "Respeto" }, body: { en: "We listen first.", es: "Primero escuchamos." } },
        { title: { en: "Honesty", es: "Honestidad" }, body: null },
      ],
      different: [{ title: { en: "Answered day and night", es: "Atendemos de día y de noche" }, body: null }],
    });
    // The public site reads the same words; another agency's page stays empty.
    const site = (await (await call("/public/site", "demo.localhost")).json()) as PublicSite;
    expect(site.website.about.mission).toEqual({ en: "Help people stay where they live.", es: "Ayudar a las personas a quedarse donde viven." });
    expect((await about("app.tk.localhost")).values).toEqual([]);
    // Clearing both languages takes a part off the page.
    await patch({ story: { en: "", es: "" } });
    expect((await about()).story).toBeNull();
  });

  it("WEB-14 refuses one language alone, a text with no title, too many values and an empty change", async () => {
    expect(await message(await patch({ mission: { en: "Help", es: "" } }))).toBe("Enter the mission in English and in Spanish, or clear both");
    expect(await message(await patch({ values: [{ body: { en: "Why", es: "Por qué" } }] }))).toBe("Enter a title for value 1, or clear its text");
    const point = { title: { en: "a", es: "a" } };
    expect(await message(await patch({ different: Array.from({ length: 7 }, () => point) }))).toBe("Enter 6 differences at most");
    expect(await message(await patch({ values: "kind" }))).toBe("Send the values as a list");
    expect(await message(await patch({}))).toBe("Send a part of the about page to change");
  });
});
