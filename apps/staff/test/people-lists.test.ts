// D-131: the staff list, the directory, Settings › Users, Community partners and Regional Centers follow the
// index page standard: filters (never tabs or pills) on the shared toolbar, the search out of the address, a
// Table/Cards switch for people and places, and a photo or initials on each row and card.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CENTER_LIST_STATUSES, STAFF_ATTENTION, STAFF_LIST_STATUSES, USERS_SHOWS } from "@tendline/contracts";
import { staffFilters } from "../app/staff/filters";
import { staffWords, terms } from "@tendline/i18n";
import { rowMatches } from "@tendline/ui/list-rows";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

describe("people and places lists on the index page standard (D-131)", () => {
  it("STAFF-01 D-131 D-159 Status starts on Active and starts Show again; Inactive has no Show", () => {
    const [t, names] = [staffWords("en"), terms("en")];
    const all = staffFilters(t, names, { statuses: [], shows: [{ value: "", label: "All" }] });
    expect(all.map((x) => x.key)).toEqual(["status", "attention", "role"]);
    expect(all[0]).toMatchObject({ start: "active", resets: ["attention"] });
    expect(all[2]!.options[0]).toEqual({ value: "", label: t.visits.staff.allRoles });
    expect(staffFilters(t, names, { statuses: [], shows: [] }).map((x) => x.key)).toEqual(["status", "role"]);
    expect([...STAFF_LIST_STATUSES]).toEqual(["all", "active", "inactive"]);
    expect([...STAFF_ATTENTION]).toEqual(["lapsed", "expiring"]);
  });

  it("STAFF-01 D-131 keeps the search words out of the address and the export", () => {
    const page = read("app/staff/page.tsx");
    // The export link holds the filters on screen, never the search words.
    expect(page).toContain("Object.entries({ status: f.status, role: f.role, attention: f.attention, sort: f.sort })");
    expect(page).toContain('STAFF_LIST_QUERY.filter((k) => k !== "q")');
    expect(read("app/staff/staff-search.tsx")).toContain("find={findStaff}");
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).visits.staff;
      expect(w.matchLine(1)).toMatch(/^1 /);
      expect(w.matchLine(80)).toContain("80");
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
    // Only the region reaches the API's address; the search runs over the rows already on the page.
    expect(page).toContain("new URLSearchParams({ region })");
    expect(page).not.toContain("DIRECTORY_QUERY");
    expect(page).toContain("<ListRows");
    expect(read("app/directory/directory-cards.tsx")).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="lg" label={false}');
  });

  it("PLAT-01 PORTAL-01 D-131 makes Show a filter on Settings › Users, with a search out of the address", () => {
    const page = read("app/settings/users/page.tsx");
    expect(page).toContain("<IndexFilters");
    expect(page).toContain('{ key: "show", label: w.show, icon: "show", start: "people", menu: true');
    expect([...USERS_SHOWS]).toEqual(["people", "portal", "roles"]);
    // No search form posting words to the address.
    expect(page).not.toContain('name="q"');
    expect(page).toContain("<ListSearch>");
    // An old ?view=roles link opens the same list.
    expect(page).toContain("redirect(`${BASE}?show=${query.view}`)");
    expect(page).toContain("<UserCards");
    expect(page).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="sm" label={false}');
    expect(read("app/settings/users/user-cards.tsx")).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="lg" label={false}');
    expect(read("app/settings/users/portal-users.tsx")).toContain("<RowShown");
  });

  it("VISIT-17 PLAT-12 Community partners show the place's photo or its initials, in the table and on the cards", () => {
    expect(read("app/community-partners/partners-table.tsx")).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="sm" shape="rounded" label={false}');
    expect(read("app/community-partners/partner-cards.tsx")).toContain('<PersonAvatar name={p.name} photoId={p.photoId} size="lg" shape="rounded" label={false}');
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).office.partners;
      expect(w.noMatchText).toContain(w.allKinds);
    }
  });

  it("PLAT-07 D-131 the empty In use list of Regional Centers names the choice that shows the others", () => {
    expect([...CENTER_LIST_STATUSES]).toEqual(["all", "active", "retired"]);
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).office.centers;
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
