import { SCHEDULE_VIEWS } from "@tendline/contracts";
import { ViewButtons } from "@/components/list-parts";
import { getWords } from "@/lib/lang";
import { lookHref, type VisitsLook } from "@/lib/visits";

/** D-169: List, Week and Month, joined onto the search bar of Visits. */
export async function LookButtons({ current, ...at }: { current: VisitsLook } & Parameters<typeof lookHref>[1]) {
  const w = (await getWords()).t.schedule;
  return <ViewButtons label={w.views} current={current} views={SCHEDULE_VIEWS.map((v) => ({ key: v, label: w.view[v], href: lookHref(v, at) }))} />;
}
