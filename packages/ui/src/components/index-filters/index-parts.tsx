import type { ElementType, ReactNode } from "react";
import { Card } from "@wizeworks/silicaui-react";
import { ChevronRight, LayoutGrid, List } from "../../icons";
import { SEGMENT } from "../filter-bar/segment";

/**
 * D-131, D-159: the Table and Cards segments, joined onto the search bar. The view lives in the address
 * (`?view=cards`), so a shared link opens the same way. A phone has none: its table already stacks.
 */
export function IndexViews({ cards, tableHref, cardsHref, words, link: LinkAs = "a" }: { cards: boolean; tableHref: string; cardsHref: string; words: { views: string; table: string; cards: string }; link?: ElementType }) {
  const view = (on: boolean, href: string, text: string, Icon: ElementType) => (
    <LinkAs href={href} aria-label={text} title={text} aria-current={on ? "true" : undefined} className={`${SEGMENT} px-3.5 max-sm:hidden ${on ? "bg-primary/10 text-primary" : ""}`}>
      <Icon aria-hidden className="size-4" />
    </LinkAs>
  );
  return (
    <span role="group" aria-label={words.views} className="contents">
      {view(!cards, tableHref, words.table, List)}
      {view(cards, cardsHref, words.cards, LayoutGrid)}
    </span>
  );
}

/**
 * D-143, D-159: an index page's list. `toolbar` (the search bar) and `numbers` (the tiles) are over it, never in its
 * card, since they change what it shows. The card holds the rows and the foot (`ListFoot`, marked `data-pager`).
 *
 * Table view from 640 px: one card. A list part that brings its own card (a table in a `Card`, an empty state in a
 * `Card`) loses that card's frame here, so the page shows one card, not two. Cards view (`cards`), and every list on
 * a phone: the list has its own card or cards, with the foot under them.
 */
const LOOSE_ON_PHONE = "max-sm:gap-3 max-sm:overflow-visible max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none";
const INNER_FLAT = "sm:overflow-clip sm:[&_.card]:rounded-none sm:[&_.card]:border-0 sm:[&_.card]:bg-transparent sm:[&_.card]:shadow-none";
const PAGER_FOOT = "sm:[&_[data-pager]]:border-t sm:[&_[data-pager]]:border-base-300 sm:[&_[data-pager]]:px-(--card-edge) sm:[&_[data-pager]]:py-3";
export function IndexList({ toolbar, numbers, cards = false, children }: { toolbar?: ReactNode; numbers?: ReactNode; cards?: boolean; children: ReactNode }) {
  const list = cards ? (
    <div data-index-list className="flex flex-col gap-3">{children}</div>
  ) : (
    <Card data-index-list className={`${LOOSE_ON_PHONE} ${INNER_FLAT} ${PAGER_FOOT}`}>{children}</Card>
  );
  if (!toolbar && !numbers) return list;
  return (
    <div className="flex min-w-0 flex-col gap-page">
      {toolbar}
      {numbers}
      {list}
    </div>
  );
}

/**
 * D-159: the last column of a list whose rows open: a chevron, so a row reads as a link. Gone where the table stacks.
 * The row's own link does the work, so this is not one.
 */
export const OpenHead = ({ label }: { label: string }) => <th scope="col" className="w-px @max-3xl:hidden"><span className="sr-only">{label}</span></th>;
export const OpenCell = () => <td className="w-px @max-3xl:hidden"><ChevronRight aria-hidden className="size-4 text-secondary" /></td>;
