import Link from "next/link";
import { IndexNumber as SharedNumber, IndexViews as SharedViews } from "@tendline/ui/index-parts";
import type { StaffWords } from "@tendline/i18n";

/** D-131: the shared number of an index page's strip (`@tendline/ui/index-parts`), with the app's link. */
export function IndexNumber(props: { href: string; title: string; count: number; desc?: string; current: boolean }) {
  return <SharedNumber {...props} link={Link} />;
}

/** D-131: the shared Table and Cards switch, with the app's link. */
export function IndexViews(props: { cards: boolean; tableHref: string; cardsHref: string; words: StaffWords["shared"]["index"] }) {
  return <SharedViews {...props} link={Link} />;
}

/** D-143: the list with its toolbar inside a card (`@tendline/ui/index-parts`). */
export { IndexList } from "@tendline/ui/index-parts";
