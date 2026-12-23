// D-131, the index page standard, on the consultant app's lists of people and places: Individuals (VISIT-15),
// the directory (STAFF-07), Regional Centers and community partners (VISIT-17, VISIT-18). Synthetic rows only.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MY_CLIENT_SHOWS, PLACE_WHYS, type MyClientRow, type MyPartnerRow } from "@tendline/contracts";
import { fieldWords } from "@tendline/i18n";
import { clientRows, showCounts, showOf } from "@/lib/client-list";
import { listHref, pageOf } from "@/lib/index-list";
import { inKind, isWhy, kindsOf, whyCounts, whyOf } from "@/lib/place-filter";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const client = (id: string, plan: boolean, next: MyClientRow["nextVisit"]): MyClientRow => ({ id, firstName: `Fix${id}`, lastName: "Ture", city: "Fresno", facility: null, plan, nextVisit: next });
const partner = (id: string, extra: Partial<MyPartnerRow>): MyPartnerRow => ({ id, name: `Place ${id}`, photoId: null, type: "group_home", privatePay: false, city: null, phone: null, assigned: false, mine: 0, ...extra });

describe("the consultant app's index pages (D-131)", () => {
  it("D-131 wraps the shared toolbar, number and view switch with the app's router, link and words, as the office does", () => {
    const filters = read("components/index-filters.tsx");
    expect(filters).toContain('from "@tendline/ui/index-filters"');
    expect(filters).toContain("router.replace(href, { scroll: false })");
    expect(filters).toContain("words={t.index}");
    const parts = read("components/index-parts.tsx");
    expect(parts).toContain('from "@tendline/ui/index-parts"');
    expect(parts).toContain("link={Link}");
    for (const lang of ["en", "es"] as const) expect(fieldWords(lang).index.cards).toBeTruthy();
  });

  it("VISIT-15 D-131 Individuals: the number strip and the Show filter come from one list, and sort is in the panel", () => {
    const rows = [client("a", true, { day: "2026-12-24", time: "09:00" }), client("b", false, null), client("c", false, { day: "2026-12-23", time: "15:30" })];
    expect(showCounts(rows)).toEqual({ no_plan: 2, no_visit: 1 });
    expect(clientRows(rows, showOf("no_plan"), undefined).map((c) => c.id)).toEqual(["b", "c"]);
    expect(clientRows(rows, showOf("no_visit"), undefined).map((c) => c.id)).toEqual(["b"]);
    // By name as the API sends them; the next visit first, none booked last.
    expect(clientRows(rows, showOf(undefined), undefined).map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(clientRows(rows, null, "next").map((c) => c.id)).toEqual(["c", "a", "b"]);
    expect(showOf("everyone")).toBeNull();

    const page = read("app/individuals/page.tsx");
    expect(page).toContain("<StatStrip");
    expect(page).toContain("MY_CLIENT_SHOWS.map((s) => ({ key: s, title: w.shows[s]");
    const list = read("app/individuals/client-list.tsx");
    expect(list).toContain("<IndexFilters");
    expect(list).toContain('{ key: "show", label: w.show, place: "row", options: shows }');
    expect(list).toContain('{ key: "sort", label: w.sort, place: "panel", counts: false');
    for (const lang of ["en", "es"] as const) for (const s of MY_CLIENT_SHOWS) expect(fieldWords(lang).clients.shows[s]).toBeTruthy();
  });

  it("VISIT-15 D-131 Individuals show by initials only, in the table and the cards, and the search stays out of the address", () => {
    for (const file of ["app/individuals/client-list.tsx", "app/individuals/client-cards.tsx"]) {
      const text = read(file);
      expect(text).toContain("<PersonAvatar name={clientName(c)}");
      // No client photo in the consultant's lists, and never more of a name than "Adrian S.".
      expect(text).not.toContain("photoId");
      expect(text).not.toContain("fullName");
    }
    expect(read("app/individuals/client-list.tsx")).toContain("useState(\"\")");
    expect(read("app/individuals/client-list.tsx")).not.toMatch(/\.set\("q"/);
  });

  it("STAFF-07 D-131 Directory: Region is the filter in the address, each colleague shows a photo or initials, in a table or cards", () => {
    const list = read("app/directory/people-list.tsx");
    expect(list).toContain('{ key: "region", label: w.region, place: "row", options: regions }');
    expect(list).toContain("photoId={p.photoId}");
    expect(list).toContain("<PeopleCards");
    // The search palette opens a colleague at their own row or card.
    expect(list.match(/id=\{`p-\$\{p\.id\}`\}/g)).toHaveLength(2);
    expect(read("app/directory/page.tsx")).toContain("<IndexViews");
    expect(read("app/photos/[id]/route.ts")).toContain("passThrough(await apiRaw(`/photos/${id}`");
  });

  it("VISIT-17 VISIT-18 D-131 Community partners: Kind is a filter, not tabs, kept at ?kind=; Why counts follow the kind", () => {
    const partners = [partner("a", { assigned: true }), partner("b", { mine: 2 }), partner("c", { type: null, privatePay: true, assigned: true }), partner("d", { type: "day_program", privatePay: true, mine: 1 })];
    expect(kindsOf(partners)).toEqual(["group_home", "day_program", "private_pay"]);
    expect(partners.filter((p) => inKind(p, "private_pay")).map((p) => p.id)).toEqual(["c", "d"]);
    expect(whyCounts(partners)).toEqual({ assigned: 2, through: 2 });
    expect(partners.filter((p) => isWhy(p, "through")).map((p) => p.id)).toEqual(["b", "d"]);
    expect(whyOf("nearby")).toBeNull();

    const page = read("app/community-partners/page.tsx");
    expect(page).not.toContain("LinkTabs");
    expect(page).toContain('{ key: "kind", label: w.kinds, place: "row" as const');
    expect(page).toContain("photoId: p.photoId");
    expect(read("app/regional-centers/page.tsx")).toContain('{ key: "why", label: w.why, place: "row"');
    expect(read("components/place-list.tsx")).toContain('shape="rounded"');
    for (const lang of ["en", "es"] as const) for (const x of PLACE_WHYS) expect(fieldWords(lang).places.whys[x]).toBeTruthy();
  });

  it("D-131 keeps the filters, the view and the page in the address, and the page between 1 and the last", () => {
    expect(listHref("/community-partners", { kind: "group_home", view: "cards", page: "2" }, { page: undefined })).toBe("/community-partners?kind=group_home&view=cards");
    expect(listHref("/regional-centers", { why: undefined }, {})).toBe("/regional-centers");
    const rows = Array.from({ length: 30 }, (_, i) => i);
    expect(pageOf(rows, "2")).toEqual({ page: 2, rows: rows.slice(25) });
    expect(pageOf(rows, "9").page).toBe(2);
    expect(pageOf(rows, "x").page).toBe(1);
    expect(pageOf([], "3")).toEqual({ page: 1, rows: [] });
  });
});
