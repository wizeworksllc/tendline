import type { ElementType } from "react";
import { Card, StatDesc, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import { LayoutGrid, List } from "../../icons";
import { ViewSwitch } from "../view-switch/view-switch";

/**
 * D-131: one number of an index page's number strip (inside `StatStrip`). It is a link that sets the list's
 * filters; the one that matches the filters on screen is marked with a primary line under it.
 * link: the app's link (next/link), so a click is a client-side move.
 */
export function IndexNumber({
  href,
  title,
  count,
  desc,
  current,
  link: LinkAs = "a",
}: {
  href: string;
  title: string;
  count: number;
  desc?: string;
  current: boolean;
  link?: ElementType;
}) {
  return (
    <LinkAs
      href={href}
      aria-current={current ? "true" : undefined}
      className={`stat relative hover:bg-base-200 ${current ? "after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-primary" : ""}`}
    >
      <StatTitle className={current ? "font-semibold text-primary" : undefined}>{title}</StatTitle>
      <StatValue className={`tabular-nums ${current ? "text-primary" : ""}`}>{count}</StatValue>
      {desc && <StatDesc>{desc}</StatDesc>}
    </LinkAs>
  );
}

/**
 * D-131: the Table and Cards switch at the end of the list toolbar. The view lives in the address
 * (`?view=cards`), so a shared link opens the same way. A phone has no switch: its table already stacks.
 */
export function IndexViews({
  cards,
  tableHref,
  cardsHref,
  words,
  link,
}: {
  cards: boolean;
  tableHref: string;
  cardsHref: string;
  words: { views: string; table: string; cards: string };
  link?: ElementType;
}) {
  return (
    <ViewSwitch
      label={words.views}
      current={cards ? "cards" : "table"}
      {...(link ? { link } : {})}
      iconOnly
      views={[
        { key: "table", text: words.table, href: tableHref, icon: <List aria-hidden /> },
        { key: "cards", text: words.cards, href: cardsHref, icon: <LayoutGrid aria-hidden /> },
      ]}
    />
  );
}

/**
 * D-143: an index page's list with its toolbar. The filters, the search and the Table/Cards switch sit inside
 * a card, never bare on the page, the same way Find sits inside the list card of Team messages and Tasks.
 *
 * Table view from 640 px: one card. The toolbar is its top, with a line under it, then the list, then the pager
 * (the app's `Pager`, marked `data-pager`) as its foot. A list part that brings its own card (a table in a
 * `Card`, an empty state in a `Card`) loses that card's frame here, so the page shows one card, not two.
 * Cards view (`cards`), and every list on a phone: the toolbar is a card of its own, and the list sits under it
 * in its own card or cards, with the pager under them.
 *
 * No `toolbar`: the page has the search bar on top (`FilterBar`, D-154), so the card holds only the list and its pager.
 */
const LOOSE_ON_PHONE = "max-sm:gap-3 max-sm:overflow-visible max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none";
const INNER_FLAT = "sm:overflow-clip sm:[&_.card]:rounded-none sm:[&_.card]:border-0 sm:[&_.card]:bg-transparent sm:[&_.card]:shadow-none";
const PAGER_FOOT = "sm:[&_[data-pager]]:border-t sm:[&_[data-pager]]:border-base-300 sm:[&_[data-pager]]:px-(--card-edge) sm:[&_[data-pager]]:py-3";
export function IndexList({ toolbar, cards = false, children }: { toolbar?: React.ReactNode; cards?: boolean; children: React.ReactNode }) {
  const bar = toolbar ? <Card className="px-(--card-edge) py-3 sm:py-4">{toolbar}</Card> : null;
  if (cards) {
    return (
      <div data-index-list className="flex flex-col gap-3">
        {bar}
        {children}
      </div>
    );
  }
  return (
    <Card data-index-list className={`${LOOSE_ON_PHONE} ${INNER_FLAT} ${PAGER_FOOT}`}>
      {bar && <div className="sm:border-b sm:border-base-300">{bar}</div>}
      {children}
    </Card>
  );
}
