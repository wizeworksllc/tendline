import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { FieldIncidentTab, IncidentList as List_ } from "@tendline/contracts";
import { ChevronRight, ListTodo, ShieldCheck } from "@tendline/ui/icons";
import { clientText, kindName } from "@/app/incidents/kind";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { incidentsHref } from "@/lib/incidents";

/** QA-02 (D-100, D-151): the incidents in one table, as in the office. A row opens the incident on its own page (D-64); in a narrow space each row is a card. */
export function IncidentList({ list, view, client, today, words }: { list: List_; view: FieldIncidentTab; client: string | null; today: string; words: Words }) {
  const { lang, t, terms, f } = words;
  const w = t.incidents;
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
            <th scope="col">{w.colKind}</th>
            <th scope="col">{w.colWhen}</th>
            <th scope="col">{w.individual}</th>
            <th scope="col">{w.colReporter}</th>
            <th scope="col">{w.colState}</th>
            <th className="@max-xl:hidden"><span className="sr-only">{w.one}</span></th>
          </tr>
        </thead>
        <tbody>
          {list.items.map((x) => {
            const kind = kindName(x.kind, lang, terms);
            const when = f.label(f.dayTime(x.occurredAt, today));
            return (
              <tr key={x.id} className="row-link-host @max-xl:pe-10">
                <th scope="row" className="font-normal @max-xl:flex-1 @max-xl:basis-0">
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
                <td data-label={w.individual} className="@max-xl:order-2">{clientText(x, w) ?? <span className="text-secondary">{w.noClient}</span>}</td>
                <td data-label={w.colReporter} className="@max-xl:order-2">{x.mine ? w.you : x.reportedBy.name}</td>
                <td className="@max-xl:order-1">{x.reviewed ? <StateLabel text={w.reviewed} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}</td>
                <td className="w-8 @max-xl:absolute @max-xl:end-4 @max-xl:top-1/2 @max-xl:-translate-y-1/2">
                  <ChevronRight aria-hidden className="size-4 text-secondary" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
