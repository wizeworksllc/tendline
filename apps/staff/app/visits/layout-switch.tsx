import Link from "next/link";
import { Join } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

type Layout = "day" | "week" | "list" | "map";

/** Week, Day, List or Map: four ways to look at the same visits, Week first as it is where Visits opens. Each is a page, so the choice lives in the address. */
export async function LayoutSwitch({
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
  const t = (await getWords()).t.visits.visits.layout;
  const item = (on: boolean) => `btn join-item max-sm:flex-auto max-sm:px-2 ${on ? "btn-active" : ""}`;
  const links: [Layout, string, string][] = [
    ["week", t.week, weekHref],
    ["day", t.day, dayHref],
    ["list", t.list, listHref],
    ["map", t.map, mapHref],
  ];
  return (
    <nav aria-label={t.label}>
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
