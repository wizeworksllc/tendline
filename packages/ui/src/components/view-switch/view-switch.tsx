import type { ElementType, ReactNode } from "react";
import { Join, Tooltip } from "@wizeworks/silicaui-react";

/**
 * VISIT-01, PORTAL-04: ways to look at the same records (the staff Visits page's Week, Day, List and Map; the
 * portal roster's Month, Week, Day and List). Each view is its own page, so the choice lives in the address and
 * the browser's back button steps back through it. A row of joined buttons, the current one pressed; on a
 * phone the row takes the full width and the buttons share it.
 *
 * D-131: a list page's Table and Cards switch gives each view an icon and sets iconOnly. Each button then
 * shows its icon alone, named by its words (aria-label, and a tooltip on hover and focus), so the switch fits at the end of the
 * list toolbar after the search box. A phone always shows cards, so that switch is hidden there.
 *
 * link: the app's link (next/link), so a switch is a client-side move.
 */
export function ViewSwitch<K extends string>({
  label,
  current,
  views,
  link: LinkAs = "a",
  iconOnly = false,
}: {
  label: string;
  current: K;
  views: { key: K; text: string; href: string; icon?: ReactNode }[];
  link?: ElementType;
  iconOnly?: boolean;
}) {
  const item = (on: boolean) =>
    iconOnly ? `btn btn-square join-item ${on ? "btn-primary" : ""}` : `btn join-item max-sm:flex-auto max-sm:px-2 ${on ? "btn-primary" : ""}`;
  return (
    <nav aria-label={label} className={iconOnly ? "max-sm:hidden" : undefined}>
      <Join className={iconOnly ? undefined : "max-sm:flex max-sm:w-full"}>
        {views.map((v) => {
          const link = (
            <LinkAs key={v.key} href={v.href} className={item(current === v.key)} aria-current={current === v.key ? "page" : undefined} aria-label={iconOnly ? v.text : undefined}>
              {iconOnly ? v.icon : v.text}
            </LinkAs>
          );
          return iconOnly ? (
            <Tooltip key={v.key} content={v.text} delay={400}>
              {link}
            </Tooltip>
          ) : (
            link
          );
        })}
      </Join>
    </nav>
  );
}
