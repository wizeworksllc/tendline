// PLAT-08 D-143: an index page's toolbar sits inside a card. Table view is one card from 640 px;
// Cards view gives the toolbar a card of its own and never puts a card around the cards.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IndexList } from "../src/components/index-filters/index-parts";

const html = (cards: boolean) =>
  renderToStaticMarkup(
    <IndexList cards={cards} toolbar={<input aria-label="Find" />}>
      <section className="card">rows</section>
      <div data-pager>Showing 1–25 of 132</div>
    </IndexList>,
  );

describe("PLAT-08 D-143 IndexList", () => {
  it("PLAT-08 D-143: Table view joins toolbar, list and pager into one card from 640 px", () => {
    const out = html(false);
    expect(out).toContain('aria-label="Find"');
    // One card from sm: the list's own card loses its frame there, and the pager is its foot.
    expect(out).toContain("sm:[&amp;_.card]:border-0");
    expect(out).toContain("sm:[&amp;_[data-pager]]:border-t");
    // The toolbar has a line under it.
    expect(out).toContain("sm:border-b");
  });

  it("PLAT-08 D-143: Cards view gives the toolbar its own card and no card around the cards", () => {
    const out = html(true);
    expect(out).toContain('aria-label="Find"');
    // No card around the cards: nothing is flattened, and the pager stays under them.
    expect(out).not.toContain("[&amp;_.card]:border-0");
    expect(out).not.toContain("[&amp;_[data-pager]]");
  });
});
