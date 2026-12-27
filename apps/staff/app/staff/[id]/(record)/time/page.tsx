import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSort, PERSON_TIME_SORTS, PERSON_TIME_SORT_START, sortRows } from "@tendline/contracts";
import { timeKindName } from "@tendline/i18n";
import { Clock } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { LogOwnTime } from "../../../log-own-time";
import { timeColumns, timeState, TimeTable } from "../../../record-tables";
import { staffFrame } from "../../frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.time };
}

/** TIME-01, TIME-03, D-161: this person's days and other work, for whoever approves their time. */
export default async function StaffTimePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, words] = await Promise.all([params, searchParams, getWords()]);
  const { time, user } = await staffFrame(id);
  if (!time) notFound();
  const { lang, t, f } = words;
  const w = t.office.records.staff;
  const rows = sortRows(time.items, listSort(asked.sort, PERSON_TIME_SORTS, PERSON_TIME_SORT_START), { day: (x) => x.day, hours: (x) => x.minutes, status: (x) => timeState(x, words).text });
  const empty = (title: string, text: string) => (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={<Clock aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <TabLede text={w.timeLede}>{user?.id === id && <LogOwnTime />}</TabLede>
        <IndexList toolbar={rows.length > ONE_PAGE ? <IndexFilters filters={[]} find="findFilter" sorts={{ columns: Object.values(timeColumns(t)), start: PERSON_TIME_SORT_START }} /> : undefined}>
          {rows.length ? (
            <ListRows
              rows={rows.map((x) => (x.kind === "entry" ? { id: x.entry.id, text: `${f.shortDay(x.day)} ${timeKindName(x.entry.kind, lang)} ${x.entry.note ?? ""}` } : { id: x.day, text: `${f.shortDay(x.day)} ${w.visits}` }))}
              empty={empty(w.noMatch, w.noMatchText)}
            >
              <TimeTable staffId={id} items={rows} />
            </ListRows>
          ) : (
            empty(w.noTime, w.noTimeText)
          )}
        </IndexList>
      </div>
    </ListSearch>
  );
}
