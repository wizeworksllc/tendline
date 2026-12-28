"use client";

import type { ServiceLogPerson } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { IndexFilters, ViewButtons } from "@/components/list-parts";
import { usePageAddress } from "@/components/page-behind";
import { clientInitials, fullName } from "@/lib/clients";
import { findServiceLogPeople } from "./log-actions";
import type { ComponentProps } from "react";

const VIEWS = ["list", "week", "day", "map"] as const; // slop-ok: the four pages of this one app
type View = (typeof VIEWS)[number];
const PATH: Record<View, string> = { list: "/visits/list", week: "/visits/week", day: "/visits", map: "/visits/map" }; // slop-ok: this app's own paths

/** D-169: the four looks of the visits, joined onto the search bar. The person, the consultant, the region and the day go along. */
export function VisitViews({ current, day }: { current: View; day?: string | undefined }) {
  const t = useWords().t.visits.visits.layout;
  const { params } = usePageAddress();
  const now = new URLSearchParams(params);
  const href = (view: View) => {
    const q = new URLSearchParams();
    for (const k of ["client", "staff", "region"]) if (now.get(k)) q.set(k, now.get(k)!);
    if (day && view === "week") q.set("week", day);
    if (day && (view === "day" || view === "map")) q.set("day", day);
    if (day && view === "list") q.set("month", day.slice(0, 7));
    return `${PATH[view]}${q.size ? `?${q}` : ""}`;
  };
  return <ViewButtons label={t.label} current={current} views={VIEWS.map((v) => ({ key: v, label: t[v], href: href(v) }))} />;
}

/** The one search bar of Week, Day and Map: the dates, a person, the filters, then the views. `day`: the day on the page when it is not today's. */
export function VisitsFilters({ current, day, client, fullNames, ...bar }: { current: View; day?: string | undefined; client: ServiceLogPerson | null; fullNames: boolean } & Omit<ComponentProps<typeof IndexFilters>, "person" | "children">) {
  const name = (c: ServiceLogPerson) => (fullNames ? fullName(c) : clientInitials(c));
  return (
    <IndexFilters
      {...bar}
      person={{ chosen: client && name(client), find: async (words) => (await findServiceLogPeople(words)).map((c) => ({ id: c.id, name: fullName(c), detail: c.uci ? `UCI ${c.uci}` : undefined })) }}
    >
      <VisitViews current={current} day={day} />
    </IndexFilters>
  );
}
