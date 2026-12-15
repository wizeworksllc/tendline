import type { ElementType } from "react";
import { Join } from "@wizeworks/silicaui-react";

/**
 * VISIT-01, PORTAL-04: ways to look at the same records (the staff Visits page's Week, Day, List and Map; the
 * portal roster's Month, Week, Day and List). Each view is its own page, so the choice lives in the address and
 * the browser's back button steps back through it. A row of joined buttons, the current one pressed; on a
 * phone the row takes the full width and the buttons share it.
 *
 * link: the app's link (next/link), so a switch is a client-side move.
 */
export function ViewSwitch<K extends string>({
  label,
  current,
  views,
  link: LinkAs = "a",
}: {
  label: string;
  current: K;
  views: { key: K; text: string; href: string }[];
  link?: ElementType;
}) {
  const item = (on: boolean) => `btn join-item max-sm:flex-auto max-sm:px-2 ${on ? "btn-primary" : ""}`;
  return (
    <nav aria-label={label}>
      <Join className="max-sm:flex max-sm:w-full">
        {views.map((v) => (
          <LinkAs key={v.key} href={v.href} className={item(current === v.key)} aria-current={current === v.key ? "page" : undefined}>
            {v.text}
          </LinkAs>
        ))}
      </Join>
    </nav>
  );
}
