import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { incidentSortStart, type FieldIncidentTab, type IncidentList as List_, type IncidentSort } from "@tendline/contracts";
import type { FieldWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";
import { ListTodo, ShieldCheck } from "@tendline/ui/icons";
import { clientText, kindName } from "@/app/incidents/kind";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";
import { incidentsHref } from "@/lib/incidents";

/** D-159: what the incidents can be sorted by, for the table's column names and a phone's Sort. */
export const incidentColumns = ({ incidents: w }: Pick<FieldWords, "incidents">): Record<IncidentSort, SortColumn<IncidentSort>> => ({
  kind: { key: "kind", label: w.colKind, holds: "text" },
  when: { key: "when", label: w.colWhen, holds: "date" },
  client: { key: "client", label: w.individual, holds: "text" },
  reporter: { key: "reporter", label: w.colReporter, holds: "text" },
  state: { key: "state", label: w.colState, holds: "status" },
});

/** QA-02 (D-100, D-151): the incidents in one table, as in the office. A row opens the incident on its own page (D-64); in a narrow space each row is a card. */
export function IncidentList({ list, view, client, today, words }: { list: List_; view: FieldIncidentTab; client: string | null; today: string; words: Words }) {
  const { lang, t, terms, f } = words;
  const w = t.incidents;
  const columns = incidentColumns(t);
  const start = incidentSortStart(view);
  if (!list.items.length) {
    const none = list.counts.all === 0;
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={<ShieldCheck aria-hidden />}
            title={none ? w.none : view === "waiting" ? w.noneWaiting : w.noneReviewed}
            description={none ? w.noneAtAll : view === "waiting" ? w.noneWaitingText : w.noneReviewedText}
          />
        </CardBody>
      </Card>
    );
  }
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <SortHead column={columns.kind} start={start} />
            <SortHead column={columns.when} start={start} />
            <SortHead column={columns.client} start={start} />
            <SortHead column={columns.reporter} start={start} />
            <SortHead column={columns.state} start={start} />
            <RowOpenHead label={t.index.open} />
          </tr>
        </thead>
        <tbody>
          {list.items.map((x) => {
            const who = clientText(x, w);
            const kind = kindName(x.kind, lang, terms);
            const when = f.label(f.dayTime(x.occurredAt, today));
            return (
              <tr key={x.id} className={`row-link-host ${ROW_ROOM}`}>
                <th scope="row" className="font-normal @max-xl:grow @max-xl:basis-[calc(100%-8.5rem)]">
                  <span className="flex flex-col gap-0.5">
                    <Link href={incidentsHref(view, { open: x.id, client })} className="row-link font-semibold" aria-label={w.openOne(kind, when)}>{kind}</Link>
                    {x.myAction && (
                      <span className={`flex items-center gap-1.5 text-sm font-semibold ${x.myAction.state === "overdue" ? "text-error" : "text-warning"}`}>
                        <ListTodo aria-hidden className="size-4 shrink-0" />
                        {w.actionFor(f.shortDay(x.myAction.dueOn))}
                      </span>
                    )}
                  </span>
                </th>
                <td data-label={w.colWhen} className="whitespace-nowrap @max-xl:order-2">{when}</td>
                <td data-label={w.individual} className="whitespace-nowrap @max-xl:order-2">
                  {who ? (
                    <span className="inline-flex items-center gap-2 align-middle">
                      <PersonAvatar name={who} size="xs" label={false} className="flex-none @max-xl:hidden" />
                      {who}
                    </span>
                  ) : (
                    <span className="text-secondary">{w.noClient}</span>
                  )}
                </td>
                <td data-label={w.colReporter} className="@max-xl:order-2">{x.mine ? w.you : x.reportedBy.name}</td>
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
