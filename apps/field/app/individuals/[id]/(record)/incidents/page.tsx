import Link from "next/link";
import { FIELD_INCIDENT_TABS, incidentSortStart, listPage, listSize, MY_CLIENT_INCIDENT_SORTS, type IncidentList } from "@tendline/contracts";
import { Plus, ShieldCheck } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { person } from "@/app/individuals/data";
import { PersonIncidents } from "@/components/individual/incidents-table";
import { incidentColumns } from "@/components/incidents/incident-list";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { NoRows, ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { reportHref } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";

/** QA-02, D-161: every incident the reader sees about one individual. */
export default async function PersonIncidentsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const view = FIELD_INCIDENT_TABS.find((x) => x === asked.view) ?? "all";
  const q = new URLSearchParams({ view, client: id, size: String(listSize(asked.size)), page: String(listPage(asked.page)), ...(asked.sort ? { sort: asked.sort } : {}) });
  const [, list, words] = await Promise.all([person(id), read<IncidentList>(`/incidents?${q}`), getWords()]);
  const { t } = words;
  const w = t.clients.incidents;
  const columns = incidentColumns(t);
  return (
    <>
      <div className="flex justify-end">
        <Link href={reportHref(id)} scroll={false} className="btn max-sm:min-h-11 max-sm:w-full">
          <Plus aria-hidden />
          {w.add}
        </Link>
      </div>
      <IndexList
        toolbar={
          list.counts.all > ONE_PAGE ? (
            <IndexFilters
              sorts={{ columns: MY_CLIENT_INCIDENT_SORTS.map((x) => columns[x]), start: incidentSortStart(view) }}
              filters={[{ key: "view", label: t.incidents.views, icon: "status", start: "all", resets: ["sort"], options: FIELD_INCIDENT_TABS.map((x) => ({ value: x, label: t.incidents.view[x], count: list.counts[x] })) }]}
            />
          ) : undefined
        }
      >
        {list.items.length ? (
          <>
            <PersonIncidents id={id} items={list.items} view={view} words={words} />
            <ListFoot page={list.page} total={list.counts[view]} />
          </>
        ) : (
          <NoRows icon={<ShieldCheck aria-hidden />} title={list.counts.all ? w.noMatch : w.none} text={list.counts.all ? undefined : w.noneText} />
        )}
      </IndexList>
    </>
  );
}
