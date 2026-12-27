import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { FACILITY_SESSION_STATUSES, listSort, SESSION_SORTS, SESSION_SORT_START, sortRows } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { CalendarDays } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartner, getSessions } from "../../../data";
import { partnerPage, sessionState } from "../../../partners";
import { sessionColumns, SessionsTable } from "../../../record-tables";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.sessions };
}

/** VISIT-10, D-161: training and consulting for the partner's own staff, the newest day first. */
export default async function PartnerSessionsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can, { lang, t, terms }] = await Promise.all([params, searchParams, rights(), getWords()]);
  if (!can.see.visits) notFound();
  const [one, list] = await Promise.all([getPartner(id), getSessions(id)]);
  if (!one) notFound();
  const w = t.office.partners;
  const r = t.office.records.partner;
  const state = FACILITY_SESSION_STATUSES.find((s) => s === asked.state);
  const rows = sortRows(list.items.filter((s) => !state || s.status === state), listSort(asked.sort, SESSION_SORTS, SESSION_SORT_START), {
    when: (s) => `${s.scheduledStart.day} ${s.scheduledStart.time}`,
    what: (s) => `${terms.service[s.service]} ${s.topic ?? ""}`,
    who: (s) => s.staff.name,
    state: (s) => sessionState(s, lang).text,
  });
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <TabLede text={w.sessionsText}>
          {can.settings && one.facility.active && <Link href={`${partnerPage(id)}/sessions/new`} scroll={false} className="btn">{r.bookSession}</Link>}
        </TabLede>
        <IndexList
          toolbar={
            list.items.length > ONE_PAGE ? (
              <IndexFilters
                find="findFilter"
                filters={[
                  {
                    key: "state",
                    label: t.settings.facilities.state,
                    icon: "status",
                    options: [
                      { value: "", label: listPageWords(lang).bar.all, count: list.items.length },
                      ...FACILITY_SESSION_STATUSES.map((s) => ({ value: s, label: terms.facilitySessionStatus[s], count: list.items.filter((x) => x.status === s).length })),
                    ],
                  },
                ]}
                sorts={{ columns: Object.values(sessionColumns(t)), start: SESSION_SORT_START }}
              />
            ) : undefined
          }
        >
          {rows.length ? (
            <ListRows rows={rows.map((s) => ({ id: s.id, text: [terms.service[s.service], s.topic, s.staff.name].filter(Boolean).join(" ") }))} empty={empty(r.noMatch, r.noMatchText)}>
              <SessionsTable items={rows} canEdit={can.settings} />
            </ListRows>
          ) : list.items.length ? (
            empty(r.noMatch, r.noMatchText)
          ) : (
            empty(w.noSessions, w.noSessionsText)
          )}
        </IndexList>
      </div>
    </ListSearch>
  );
}
