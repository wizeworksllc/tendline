import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { incidentSortStart, type IncidentRow, type IncidentSort, type IncidentView } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { kindName } from "@/lib/incidents";
import { getWords } from "@/lib/lang";

export function clientIncidentColumns(t: StaffWords): Record<Exclude<IncidentSort, "client">, SortColumn<IncidentSort>> {
  const w = t.quality.incidents;
  return {
    when: { key: "when", label: w.colWhen, holds: "date" },
    kind: { key: "kind", label: w.what, holds: "text" },
    reporter: { key: "reporter", label: w.colReporter, holds: "text" },
    state: { key: "state", label: w.colState, holds: "status" },
  };
}

/** QA-02, D-161: an individual's incidents. short: Overview's few: no sorting, and who wrote it is under what happened. */
export async function ClientIncidentsTable({ items, today, view = "all", short = false }: { items: IncidentRow[]; today: string; view?: IncidentView; short?: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.quality.incidents;
  const columns = clientIncidentColumns(t);
  const head = (key: keyof typeof columns) => (short ? <th scope="col">{columns[key].label}</th> : <SortHead column={columns[key]} start={incidentSortStart(view)} />);
  return (
    <Card>
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("when")}
            {head("kind")}
            {!short && head("reporter")}
            {!short && <th scope="col" className="text-end">{w.colActions}</th>}
            {head("state")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((x) => {
            const when = f.label(f.dayTime(x.occurredAt, today));
            const kind = kindName(x.kind, lang, terms);
            return (
              <tr key={x.id} className="row-link-host">
                <th scope="row" className="font-normal whitespace-nowrap">
                  <Link href={`/incidents/${x.id}`} className="row-link font-semibold" aria-label={w.openIncident(kind, when)}>{when}</Link>
                </th>
                <td className={short ? "w-full @max-xl:basis-full" : "@max-xl:basis-full"}>
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{kind}</span>
                    {short && <span className="text-sm text-secondary">{w.writtenBy(x.reportedBy.name)}</span>}
                  </span>
                </td>
                {!short && (
                  <td data-label={w.colReporter}>
                    <span className="inline-flex items-center gap-2 whitespace-nowrap">
                      <PersonAvatar name={x.reportedBy.name} photoId={null} size="sm" label={false} className="flex-none" />
                      {x.reportedBy.name}
                    </span>
                  </td>
                )}
                {!short && <td data-label={w.colActions} className="text-end tabular-nums">{x.openActions}</td>}
                <td>{x.reviewed ? <StateLabel text={w.reviewed} tone="ok" /> : <StateLabel text={w.waiting} tone="warning" />}</td>
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
