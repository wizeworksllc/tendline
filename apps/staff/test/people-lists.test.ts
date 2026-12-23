// D-131: the staff list, the directory, Settings › Users, Community partners and Regional Centers follow the
// index page standard: filters (never tabs or pills) on the shared toolbar, the search out of the address, a
// Table/Cards switch for people and places, and a photo or initials on each row and card.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CENTER_LIST_STATUSES, STAFF_ATTENTION, STAFF_LIST_STATUSES, USERS_SHOWS } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { rowMatches } from "../lib/row-search";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** A page on the standard: no tabs or pills as list filters, the shared toolbar. */
function onTheStandard(page: string, toolbar: string) {
  expect(page).not.toContain("StatusTabs");
  expect(page).not.toContain("FilterPills");
  expect(toolbar).toContain("<IndexFilters");
}

describe("people and places lists on the index page standard (D-131)", () => {
  it("STAFF-01 D-131 puts Status, Show and Role on the toolbar, the numbers in a strip, and a Cards view", () => {
    const page = read("app/staff/page.tsx");
    const filters = read("app/staff/filters.tsx");
    onTheStandard(page, filters);
    expect(page).toContain("<StatStrip");
    expect(page).toContain("<IndexNumber");
    expect(page).toContain("<IndexViews");
    expect(page).toContain("<StaffCards");
    expect(filters).toContain('{ key: "status", label: t.status, place: "row", start: "active", resets: ["attention"]');
    expect(filters).toContain('{ key: "attention", label: t.show, place: "wide"');
    expect(filters).toContain('{ key: "role", label: t.role, place: "panel"');
    expect(page).toContain('className="btn max-sm:hidden"');
    expect(page).toContain("exportHref={items.length > 0 ? exportHref : null}");
    expect([...STAFF_LIST_STATUSES]).toEqual(["all", "active", "inactive"]);
    expect([...STAFF_ATTENTION]).toEqual(["lapsed", "expiring"]);
  });

  it("STAFF-01 D-131 keeps the search words out of the address and the export", () => {
    const filters = read("app/staff/filters.tsx");
    expect(filters).not.toContain("router.replace");
    expect(filters).toContain("useStaffSearch()");
    const page = read("app/staff/page.tsx");
    // The export link holds the filters on screen, never the search words.
    expect(page).toContain("Object.entries({ status: f.status, role: f.role, attention: f.attention })");
    expect(page).toContain('STAFF_LIST_QUERY.filter((k) => k !== "q")');
    expect(read("app/staff/staff-search.tsx")).toContain("findStaff(");
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).visits.staff;
      expect(w.matchLine(1, 1)).toMatch(/^1 /);
      expect(w.matchLine(80, 50)).toContain("50");
    }
  });

  it("STAFF-01 PLAT-12 shows each person's photo or initials, and the supervisor's beside the supervisor", () => {
    const table = read("app/staff/staff-table.tsx");
    expect(table).toContain('<PersonAvatar name={s.name} photoId={s.photoId} size="sm" label={false}');
    expect(table).toContain('<PersonAvatar name={s.supervisor.name} photoId={s.supervisorPhotoId} size="xs" label={false}');
    const cards = read("app/staff/staff-cards.tsx");
    expect(cards).toContain('<PersonAvatar name={s.name} photoId={s.photoId} size="lg" label={false}');
    // D-64: the name's link covers the card.
    expect(cards).toContain('className="row-link-host w-full"');
    expect(cards).toContain("@2xl:grid-cols-2 @5xl:grid-cols-3");
  });

  it("STAFF-07 D-131 filters the directory by region in the address and by name in the browser, as a table or cards", () => {
    const page = read("app/directory/page.tsx");
    const filters = read("app/directory/filters.tsx");
    onTheStandard(page, filters);
    expect(filters).toContain('{ key: "region", label: w.region, place: "row"');
    expect(filters).toContain("<RowSearchBox");
    // Only the region reaches the API's address; the search runs over the rows already on the page.
    expect(page).toContain("new URLSearchParams({ region })");
    expect(page).not.toContain("DIRECTORY_QUERY");
    expect(page).toContain("<RowMatch");
    expect(page).toContain("<IndexViews");
    expect(page).toContain("<DirectoryCards");
    expect(read("app/directory/directory-cards.tsx")).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="lg" label={false}');
  });

  it("PLAT-01 PORTAL-01 D-131 makes Show a filter on Settings › Users, with a search out of the address", () => {
    const page = read("app/settings/users/page.tsx");
    const filters = read("app/settings/users/filters.tsx");
    onTheStandard(page, filters);
    expect(filters).toContain('{ key: "show", label: w.show, place: "row", start: "people", options: shows }');
    expect([...USERS_SHOWS]).toEqual(["people", "portal", "roles"]);
    // No search form posting words to the address.
    expect(page).not.toContain('name="q"');
    expect(filters).toContain("<RowSearchBox");
    // An old ?view=roles link opens the same list.
    expect(page).toContain("redirect(`${BASE}?show=${query.view}`)");
    expect(page).toContain("<UserCards");
    expect(page).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="sm" label={false}');
    expect(read("app/settings/users/user-cards.tsx")).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="lg" label={false}');
    expect(read("app/settings/users/portal-users.tsx")).toContain("<RowMatch");
  });

  it("VISIT-17 D-131 makes Kind a filter with its counts on Community partners, with a place's photo and a Cards view", () => {
    const page = read("app/community-partners/page.tsx");
    const filters = read("app/community-partners/filters.tsx");
    onTheStandard(page, filters);
    expect(filters).toContain('{ key: "kind", label: t.settings.facilities.kinds, place: "row", options: kinds }');
    expect(page).toContain('{ value: "", label: t.office.partners.allKinds, count: partners.length }');
    expect(page).toContain("<IndexViews");
    expect(page).toContain("<PartnerCards");
    expect(read("app/community-partners/partners-table.tsx")).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="sm" shape="rounded" label={false}');
    expect(read("app/community-partners/partner-cards.tsx")).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="lg" shape="rounded" label={false}');
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).office.partners;
      expect(w.noMatchText).toContain(w.allKinds);
    }
  });

  it("PLAT-07 D-131 starts Regional Centers on In use, with the retired ones a Status away and a search", () => {
    const page = read("app/regional-centers/page.tsx");
    const filters = read("app/regional-centers/filters.tsx");
    onTheStandard(page, filters);
    expect(filters).toContain('{ key: "status", label: w.status, place: "row", start: "active", options: statuses }');
    expect(filters).toContain("<RowSearchBox");
    expect([...CENTER_LIST_STATUSES]).toEqual(["all", "active", "retired"]);
    expect(read("app/regional-centers/centers-table.tsx")).toContain("<RowMatch");
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).office.centers;
      // The empty In use list names the choice that shows the others.
      expect(w.noneInUseText).toContain(w.retired);
    }
  });

  it("D-131 finds a row by every word typed, in any case and order", () => {
    const row = "Rosalind Fixture Behavior consultant rosalind@demo.example.test";
    expect(rowMatches(row, "")).toBe(true);
    expect(rowMatches(row, "  fixture  ROSALIND ")).toBe(true);
    expect(rowMatches(row, "consultant demo")).toBe(true);
    expect(rowMatches(row, "rosalind bcba")).toBe(false);
  });
});
