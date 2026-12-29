import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { incidentSortStart, type FieldIncidentTab, type IncidentRow, type MY_CLIENT_INCIDENT_SORTS } from "@tendline/contracts";
import { ListTodo } from "@tendline/ui/icons";
import { kindName } from "@/app/incidents/kind";
import { incidentColumns } from "@/components/incidents/incident-list";
import { SortHead } from "@/components/list-parts";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";
import { incidentsHref } from "@/lib/incidents";

/** QA-02, D-161: the incidents about one individual: when, what with who reported it, and its review. A row opens the incident. short: the newest few on Overview, with no sorting. */
export function PersonIncidents({ id, items, view = "all", words, short = false }: { id: string; items: IncidentRow[]; view?: FieldIncidentTab; words: Words; short?: boolean }) {
  const { lang, t, terms, f } = words;
  const w = t.incidents;
  const columns = incidentColumns(t);
  const label = { when: columns.when.label, kind: t.clients.incidents.what, state: columns.state.label };
  const head = (key: (typeof MY_CLIENT_INCIDENT_SORTS)[number]) => (short ? <th scope="col">{label[key]}</th> : <SortHead column={{ ...columns[key], label: label[key] }} start={incidentSortStart(view)} />);
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("when")}
            {head("kind")}
            {head("state")}
            <RowOpenHead label={t.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((x) => {
            const kind = kindName(x.kind, lang, terms);
            const day = f.label(f.shortDay(x.occurredAt.day));
            return (
              <tr key={x.id} className={`row-link-host ${ROW_ROOM}`}>
                <th scope="row" className="font-normal @max-xl:min-w-0 @max-xl:flex-1">
                  <span className="flex flex-col whitespace-nowrap tabular-nums">
                    <Link href={incidentsHref(x.reviewed ? "reviewed" : "waiting", { open: x.id, client: id })} className="row-link font-semibold" aria-label={w.openOne(kind, day)}>{day}</Link>
                    <span className="text-sm text-secondary">{f.clock(x.occurredAt.time)}</span>
                  </span>
                </th>
                <td className="w-full @max-xl:order-2 @max-xl:basis-full">
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{kind}</span>
                    <span className="text-sm text-secondary">{x.mine ? w.youReportedIt : w.reportedBy(x.reportedBy.name)}</span>
                    {x.myAction && (
                      <span className={`flex items-center gap-1.5 text-sm font-semibold ${x.myAction.state === "overdue" ? "text-error" : "text-warning"}`}>
                        <ListTodo aria-hidden className="size-4 shrink-0" />
                        {w.actionFor(f.shortDay(x.myAction.dueOn))}
                      </span>
                    )}
                  </span>
                </td>
                <td className="@max-xl:order-1">{x.reviewed ? <StateLabel text={w.reviewed} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}</td>
                <RowOpen />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
