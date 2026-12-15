import Link from "next/link";
import { ViewSwitch } from "@tendline/ui/view-switch";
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
  return (
    <ViewSwitch
      label={t.label}
      current={current}
      link={Link}
      views={[
        { key: "week", text: t.week, href: weekHref },
        { key: "day", text: t.day, href: dayHref },
        { key: "list", text: t.list, href: listHref },
        { key: "map", text: t.map, href: mapHref },
      ]}
    />
  );
}
