import { redirect } from "next/navigation";
import { CLIENT_SERVICES, listSize, MY_VISIT_VIEWS, USAGE_WHO } from "@tendline/contracts";
import { monthAsked } from "@tendline/ui/filter-months";
import { VisitsScreen } from "@/components/visits/visits-screen";
import { getWords } from "@/lib/lang";
import { uuidParam, visitHref } from "@/lib/visits";

export async function generateMetadata() {
  return { title: (await getWords()).t.schedule.title };
}

/** D-169, VISIT-19: the person's own visits as a list. A visit opens in a side panel beside it (D-152). */
export default async function VisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const asked = await searchParams;
  // Links from before each service log had its own address.
  const open = uuidParam(asked.open);
  if (open) redirect(visitHref(open));
  return (
    <VisitsScreen
      view={MY_VISIT_VIEWS.find((x) => x === asked.view) ?? "all"}
      page={Math.max(1, Number.parseInt(asked.page ?? "1", 10) || 1)}
      size={listSize(asked.size)}
      sort={asked.sort}
      service={CLIENT_SERVICES.find((x) => x === asked.service)}
      client={uuidParam(asked.client)}
      who={USAGE_WHO.find((x) => x === asked.who)}
      usage={asked.show === "usage"}
      month={asked.month === "all" ? "all" : monthAsked(asked.month)}
    />
  );
}
