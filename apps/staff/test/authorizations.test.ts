import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { AuthorizationRow } from "@tendline/contracts";
import { staffFormat, staffWords, terms } from "@tendline/i18n";
import { authorizationFilters, columnsFor, endingGroups, listHref } from "../app/authorizations/authorizations";
import { leftText } from "../components/units-left";

const read = (file: string) => readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), "utf8");
const t = staffWords("en");
const f = staffFormat("en");
const today = "2027-01-01";
const row = (id: string, over: Partial<AuthorizationRow> = {}): AuthorizationRow => ({
  id, number: `N${id}`, client: { id: `c${id}`, firstName: "Ana", lastName: "Fixture", uci: null }, bcba: { id: "b1", name: "Bea Fixture" }, center: { id: "rc", name: "Lakeside (fictional)", shortName: "LRC" },
  service: { name: "Consulting", unit: "hour", kind: "consulting" }, startDate: "2026-07-01", endDate: "2027-01-10", unitsAuthorized: 48, unitsApproved: 48, unitsUsed: 34, unitsPeriod: "total", status: "active", renewalRequestedOn: null, open: true, ending: true, low: false, ...over,
});

describe("Authorizations (AUTH-08, D-171)", () => {
  it("AUTH-08 the status filter starts on Open and has All on top; only a reader of everyone filters by BCBA", () => {
    const filters = authorizationFilters([row("1")], {}, true, t, terms("en"));
    expect(filters[0]).toMatchObject({ key: "view", start: "open" });
    expect(filters.map((x) => x.options[0]!.label)).toEqual(["All", "All Regional Centers", "All services", "All BCBAs"]);
    expect(authorizationFilters([row("1")], {}, false, t, terms("en")).map((x) => x.key)).toEqual(["view", "center", "kind"]);
  });

  it("AUTH-04 AUTH-08 the pill leaves out one somebody asked to renew", () => {
    const [soon] = endingGroups([row("1"), row("2", { status: "renewal_requested" }), row("3", { ending: false })], today, "Write renewal", t, f);
    expect(soon!.ids).toEqual(["1"]);
    expect(soon!.title).toBe("1 ends soon with no renewal request");
    expect(soon!.list!.href).toBe("/authorizations?view=ending");
  });

  it("AUTH-03 AUTH-08 says what is left in the service's unit, and what was used past it", () => {
    expect(leftText(row("1"), t, f)).toEqual({ text: "14 hours left", of: "of 48", over: false });
    expect(leftText(row("1", { unitsUsed: 49 }), t, f)).toEqual({ text: "1 hour over", of: "of 48", over: true });
    expect(columnsFor([row("1")], t).left.label).toBe("Hours left");
    expect(columnsFor([row("1"), row("2", { service: { name: "X", unit: "15min", kind: null } })], t).left.label).toBe("Units left");
  });

  it("AUTH-08 no name goes in an address: the list's holds ids and fixed words only", () => {
    expect(listHref({ center: "rc", bcba: undefined }, "low")).toBe("/authorizations?center=rc&view=low");
    expect(listHref({}, "open")).toBe("/authorizations");
  });

  it("D-152 AUTH-08 adding is a modal and one opens as a side panel, over any page", () => {
    expect(read("app/authorizations/new/page.tsx")).toContain("<PageModal");
    expect(read("app/authorizations/[id]/page.tsx")).toContain("<ViewPanel");
    expect(read("app/@modal/(.)authorizations/new/page.tsx")).toContain("@/app/authorizations/new/page");
    expect(read("app/@panel/(.)authorizations/[id]/page.tsx")).toContain("@/app/authorizations/[id]/page");
  });
});
