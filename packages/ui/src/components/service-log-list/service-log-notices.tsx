"use client";

import type { ElementType } from "react";
import type { ServiceLogAttention, ServiceLogNoticeKey, VisitSummary } from "@tendline/contracts";
import type { FieldFormat, ListPageWords } from "@tendline/i18n";
import { NoticePill } from "../notice-pill/notice-pill";

/** D-154: the notice pill of Service logs: the visits with no submitted log and the ones sent back, in any month. */
export function ServiceLogNotices({
  attention,
  person,
  words: w,
  f,
  link,
  name,
  place,
  openHref,
  listHref,
  consultant,
}: {
  attention: ServiceLogAttention;
  /** Who is signed in: what they dismiss is theirs. */
  person: string;
  words: ListPageWords;
  f: FieldFormat;
  link: ElementType;
  name: (client: VisitSummary["client"]) => string;
  place: (v: VisitSummary) => string;
  openHref: (id: string) => string;
  listHref: Record<ServiceLogNoticeKey, string>;
  /** The office says whose log it is; a consultant's are their own. */
  consultant: boolean;
}) {
  const l = w.logs;
  const missing = (v: VisitSummary, key: ServiceLogNoticeKey, comment: string | null) =>
    key === "sent_back"
      ? comment ? [{ label: l.fix, value: comment, warn: true }] : []
      : [{ label: l.missing, value: v.servicesPerformed ? l.submit : l.servicesPerformed, warn: true }];
  return (
    <NoticePill
      name={`service-logs:${person}`}
      words={w.pill}
      link={link}
      groups={attention.groups.map((g) => ({
        key: g.key,
        label: l.group[g.key],
        title: l.title[g.key](g.ids.length),
        short: l.short[g.key](g.ids.length),
        text: l.text[g.key](g.ids.length),
        tone: g.key === "todo" ? "warning" : "error",
        ids: g.ids,
        listHref: listHref[g.key],
        listLabel: l.inList(g.ids.length),
        items: g.items.map(({ visit: v, comment }) => ({
          id: v.id,
          title: name(v.client),
          text: `${f.label(f.shortDay(v.scheduledStart.day))}, ${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}`,
          aside: consultant ? v.staff.name : undefined,
          facts: [
            { label: l.service, value: v.units === null ? v.service.name : `${v.service.name}, ${f.units(v.units, v.service.unit)}` },
            ...(consultant ? [{ label: l.consultant, value: v.staff.name }] : []),
            { label: l.location, value: place(v) },
            { label: l.times, value: v.checkIn ? (v.checkOut ? l.and(f.clock(v.checkIn.time), f.clock(v.checkOut.time)) : f.clock(v.checkIn.time)) : l.notCheckedIn },
            ...missing(v, g.key, comment),
          ],
          href: openHref(v.id),
          open: l.open,
        })),
      }))}
    />
  );
}
