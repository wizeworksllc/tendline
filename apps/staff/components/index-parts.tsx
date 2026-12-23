import Link from "next/link";
import { StatDesc, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import { LayoutGrid, List } from "@tendline/ui/icons";
import { ViewSwitch } from "@tendline/ui/view-switch";
import type { StaffWords } from "@tendline/i18n";

/**
 * D-131: one number of an index page's number strip (inside `StatStrip`). It is a link that sets the list's
 * filters; the one that matches the filters on screen is marked with a primary line under it.
 */
export function IndexNumber({ href, title, count, desc, current }: { href: string; title: string; count: number; desc?: string; current: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? "true" : undefined}
      className={`stat relative hover:bg-base-200 ${current ? "after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-primary" : ""}`}
    >
      <StatTitle className={current ? "font-semibold text-primary" : undefined}>{title}</StatTitle>
      <StatValue className={`tabular-nums ${current ? "text-primary" : ""}`}>{count}</StatValue>
      {desc && <StatDesc>{desc}</StatDesc>}
    </Link>
  );
}

/**
 * D-131: the Table and Cards switch at the end of the list toolbar. The view lives in the address
 * (`?view=cards`), so a shared link opens the same way. A phone has no switch: its table already stacks.
 */
export function IndexViews({ cards, tableHref, cardsHref, words }: { cards: boolean; tableHref: string; cardsHref: string; words: StaffWords["shared"]["index"] }) {
  return (
    <ViewSwitch
      label={words.views}
      current={cards ? "cards" : "table"}
      link={Link}
      iconOnly
      views={[
        { key: "table", text: words.table, href: tableHref, icon: <List aria-hidden /> },
        { key: "cards", text: words.cards, href: cardsHref, icon: <LayoutGrid aria-hidden /> },
      ]}
    />
  );
}
