import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { VendorServiceRow } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { matches } from "@tendline/ui/matches";
import { pick, serviceHref, serviceText } from "../app/services/services";
import { actionsFor, PALETTE_ACTIONS } from "../lib/palette-actions";
import { SET_UP, setUpFor } from "../lib/settings-nav";

const root = fileURLToPath(new URL("..", import.meta.url));

const service = (id: string, extra: Partial<VendorServiceRow> = {}): VendorServiceRow => ({
  id, regionalCenterId: "c1", name: "Focus Based Services", vendorNumber: "PX1", serviceCode: "615", subCode: null, unit: "hour", kind: "fbs", active: true,
  currentRate: null, nextRate: null, rates: [], invoiced: false, authorized: false, openFor: 0,
  center: { id: "c1", name: "Fixture Regional Center", shortName: "FRC", active: true },
  ...extra,
});

describe("the Services page (PLAT-07, D-147)", () => {
  const other = { id: "c2", name: "Old Regional Center", shortName: null, active: false };
  const items = [service("a"), service("b", { kind: "crisis" }), service("c", { active: false }), service("d", { center: other }), service("e", { kind: null })];
  const ids = (f: Parameters<typeof pick>[1]) => pick(items, f).map((s) => s.id);

  it("PLAT-07 D-147 starts on what is in use; All hides nothing (D-139)", () => {
    expect(ids({ status: "active" })).toEqual(["a", "b", "e"]);
    // A service at a center no longer in use has ended too.
    expect(ids({ status: "ended" })).toEqual(["c", "d"]);
    expect(ids({ status: "all", center: "", kind: "" })).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("PLAT-07 D-147 filters by center and kind, and searches by name, code and center", () => {
    expect(ids({ status: "all", center: "c2" })).toEqual(["d"]);
    expect(ids({ status: "all", kind: "crisis" })).toEqual(["b"]);
    for (const q of ["focus", "615", "PX1", "FRC"]) expect(serviceText(items[0]!)).toMatch(new RegExp(q, "i"));
  });

  it("PLAT-07 D-147 opens the service for those who change it, and its center for those who read it", () => {
    expect(serviceHref(items[0]!, true)).toBe("/regional-centers/c1/services/a?from=services");
    expect(serviceHref(items[0]!, false)).toBe("/regional-centers/c1#center-services");
  });
});

describe("Set up (D-147)", () => {
  it("PLAT-07 NAV-02 D-147 lists only the settings the reader may open", () => {
    expect(setUpFor("staff", ["owner"])).toEqual(["users", "onboarding", "supervision"]);
    // Billing reads the agency's settings but does not keep onboarding or incident kinds.
    expect(setUpFor("incidents", ["billing"])).toEqual([]);
    for (const page of Object.keys(SET_UP) as (keyof typeof SET_UP)[]) expect(setUpFor(page, ["consultant"]), page).toEqual([]);
    expect(setUpFor("calendar", ["owner"])).toEqual(["holidays"]);
    expect(setUpFor("calendar", ["owner"], ["calendar_sync"])).toEqual(["holidays", "calendar-sync"]);
  });

  it("PLAT-07 D-147 is on every page it is made for", () => {
    const files = readdirSync(`${root}app`, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
    const used = new Set(files.flatMap((f) => [...readFileSync(`${root}app/${f}`, "utf8").matchAll(/<SetUp page="(\w+)"/g)].map((m) => m[1])));
    expect([...used].sort()).toEqual(Object.keys(SET_UP).sort());
  });
});

describe("the search finds what to do (PLAT-05, D-147)", () => {
  const none = { settings: false, intake: false, schedule: false, staff: false, crisisLog: false, billing: false };

  it("PLAT-05 D-147 each action opens a page that exists", () => {
    for (const a of PALETTE_ACTIONS) expect(existsSync(`${root}app${a.href}/page.tsx`), a.href).toBe(true);
  });

  it("NAV-02 D-147 offers only what the reader may do", () => {
    expect(actionsFor(none).map((a) => a.id)).toEqual(["addTask", "reportIncident"]);
    expect(actionsFor({ ...none, settings: true }).map((a) => a.id)).toContain("addService");
  });

  it("PLAT-05 NAV-12 D-147 'create service' and 'crear servicio' find Add service first", () => {
    for (const [lang, q] of [["en", "create service"], ["en", "new service"], ["es", "crear servicio"], ["es", "nuevo servicio"]] as const) {
      const w = staffWords(lang).shared.actions;
      const found = PALETTE_ACTIONS.filter(({ id }) => matches(q, [w[id].label, w[id].text, w[id].find]));
      expect(found[0]?.id, q).toBe("addService");
    }
  });
});
