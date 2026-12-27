// PLAT-08 D-143 D-159: an index page. The search bar and the tiles are over the list, the rows and their foot are one card
// from 640 px, and words typed in the bar find rows on every page of the list.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { pageRows, sortRows } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { IndexList } from "../src/components/index-filters/index-parts";
import { ListRows, rowMatches, RowShown } from "../src/components/list-page/list-rows";
import { ListTiles, type ListTile } from "../src/components/list-tiles/list-tiles";

const html = (cards: boolean) =>
  renderToStaticMarkup(
    <IndexList cards={cards} toolbar={<input aria-label="Find" />} numbers={<p>numbers</p>}>
      <section className="card">rows</section>
      <div data-pager>Showing 1–25 of 132</div>
    </IndexList>,
  );

describe("PLAT-08 D-159 index page", () => {
  it("PLAT-08 the bar, then the numbers, then the list: neither is in the list's card", () => {
    const out = html(false);
    const list = out.indexOf("data-index-list");
    expect(out.indexOf('aria-label="Find"')).toBeLessThan(out.indexOf("numbers"));
    expect(out.indexOf("numbers")).toBeLessThan(list);
    // One card from sm: the list's own card loses its frame there, and the pager is its foot.
    expect(out).toContain("sm:[&amp;_.card]:border-0");
    expect(out).toContain("sm:[&amp;_[data-pager]]:border-t");
  });

  it("PLAT-08 D-143: Cards view puts no card around the cards", () => {
    const out = html(true);
    expect(out).not.toContain("[&amp;_.card]:border-0");
    expect(out).not.toContain("[&amp;_[data-pager]]");
  });

  it("PLAT-08 every tile opens a list and has the arrow; one with nothing in it is grey, except the first", () => {
    const tile = (key: string, value: number, tone: ListTile["tone"]): ListTile => ({ key, label: key, value, tone, href: `/x?show=${key}` });
    const out = renderToStaticMarkup(<ListTiles label="Numbers" tiles={[tile("all", 0, "main"), tile("late", 0, "over"), tile("soon", 4, "short")]} />);
    expect(out.match(/<a /g)).toHaveLength(3);
    expect(out.match(/<svg/g)).toHaveLength(3);
    expect(out).toContain("bg-tile-main");
    expect(out).toContain("bg-tile-none");
    expect(out).not.toContain("bg-tile-over");
    expect(out).toContain("bg-tile-short");
  });

  it("PLAT-08 a list held whole shows one page of rows, and its foot counts them all", () => {
    const ids = Array.from({ length: 23 }, (_, i) => `row${i + 1}`);
    const show = (address: string) =>
      renderToStaticMarkup(
        <ListRows rows={ids.map((id) => ({ id, text: id }))} empty="none" at={{ path: "/x", params: new URLSearchParams(address), navigate: () => {} }} turn={() => {}} words={listPageWords("en").list}>
          {ids.map((id) => <RowShown key={id} id={id}><i>{id}</i></RowShown>)}
        </ListRows>,
      );
    expect(show("").match(/<i>/g)).toHaveLength(10);
    expect(show("page=3")).toContain("<i>row23</i>");
    expect(show("page=3").match(/<i>/g)).toHaveLength(3);
    expect(show("page=99").match(/<i>/g)).toHaveLength(3);
    expect(show("size=25").match(/<i>/g)).toHaveLength(23);
    expect(show("")).toContain("23");
  });

  it("PLAT-08 finds a row by every word typed, in any case and order, with or without accents", () => {
    expect(rowMatches("Sofía Cárdenas Fresno", " cardenas SOFIA ")).toBe(true);
    expect(rowMatches("Sofía Cárdenas Fresno", "")).toBe(true);
    expect(rowMatches("Sofía Cárdenas Fresno", "sofia madera")).toBe(false);
  });

  it("PLAT-08 sorts both ways, with rows that have nothing there last each time", () => {
    const rows = [{ n: "b", v: 2 }, { n: "none", v: null }, { n: "a", v: 10 }, { n: "É", v: 2 }];
    const by = { n: (r: (typeof rows)[number]) => r.n, v: (r: (typeof rows)[number]) => r.v };
    const names = (key: "n" | "v", down: boolean) => sortRows(rows, { key, down }, by).map((r) => r.n);
    expect(names("v", false)).toEqual(["b", "É", "a", "none"]);
    expect(names("v", true)).toEqual(["a", "b", "É", "none"]);
    expect(names("n", false)).toEqual(["a", "b", "É", "none"]);
    expect(pageRows(rows, "9", 3)).toMatchObject({ page: 2, total: 4, items: [{ n: "É" }] });
  });
});
