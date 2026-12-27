import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { listSize } from "@tendline/contracts";
import { CalendarDays } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { visitOptions } from "@/app/visits/data";
import { scheduleHref } from "@/app/visits/schedule-link";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { getClient } from "../../../data";
import { COMING_START, comingColumns, comingVisits, ComingVisitsTable } from "../../coming-visits";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.record.comingVisits };
}

/** VISIT-01, D-161: every coming visit of one individual, under the record: Overview's "See all" opens it, so it is no tab. */
export default async function ClientComingVisitsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can, { t }] = await Promise.all([params, searchParams, rights(), getWords()]);
  const client = await getClient(id);
  if (!client || client.crisisOnly || !can.see.visits) notFound();
  const [list, options] = await Promise.all([
    comingVisits(id, await readerToday(), { staff: asked.staff, sort: asked.sort, size: String(listSize(asked.size)), page: asked.page }),
    visitOptions(),
  ]);
  const w = t.clients.record;
  const bookable = can.schedule && client.status === "active" && options.clients.some((c) => c.id === id);
  const v = t.visits.approvals;
  return (
    <section aria-labelledby="coming-title" className="flex flex-col gap-page">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={4} id="coming-title">{w.comingVisits}</Heading>
        <TabLede text={w.comingLede}>
          {bookable && <Link href={scheduleHref({ client: id })} className="btn">{w.bookVisit}</Link>}
        </TabLede>
      </div>
      <IndexList
        toolbar={
          list.total > ONE_PAGE || asked.staff ? (
            <IndexFilters
              filters={[{ key: "staff", label: v.consultant, icon: "staff", options: [{ value: "", label: v.allConsultants }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))] }]}
              find="findFilter"
              sorts={{ columns: comingColumns(t), start: COMING_START }}
            />
          ) : undefined
        }
      >
        {list.items.length ? (
          <div className="@container">
            <ComingVisitsTable visits={list.items} />
          </div>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<CalendarDays aria-hidden />} title={w.noComing} description={w.noComingText} />
            </CardBody>
          </Card>
        )}
        <ListFoot page={list.page} total={list.total} />
      </IndexList>
      <p className="text-secondary">{w.comingFoot}</p>
    </section>
  );
}
