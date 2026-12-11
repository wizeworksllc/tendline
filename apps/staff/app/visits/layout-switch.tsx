import Link from "next/link";
import { Join } from "@wizeworks/silicaui-react";

type Layout = "day" | "week" | "list" | "map";

/** Week, Day, List or Map: four ways to look at the same visits, Week first as it is where Visits opens. Each is a page, so the choice lives in the address. */
export function LayoutSwitch({
  current,
  dayHref,
  weekHref,
  listHref = "/visits/list",
  mapHref = "/visits/map",
}: {
  current: Layout;
  dayHref: string;
  weekHref: string;
  listHref?: string;
  mapHref?: string;
}) {
  const item = (on: boolean) => `btn join-item max-sm:flex-1 ${on ? "btn-active" : ""}`;
  const links: [Layout, string, string][] = [
    ["week", "Week", weekHref],
    ["day", "Day", dayHref],
    ["list", "List", listHref],
    ["map", "Map", mapHref],
  ];
  return (
    <nav aria-label="Visits layout">
      <Join className="max-sm:flex max-sm:w-full">
        {links.map(([key, text, href]) => (
          <Link key={key} href={href} className={item(current === key)} aria-current={current === key ? "page" : undefined}>
            {text}
          </Link>
        ))}
      </Join>
    </nav>
  );
}
