import { Card, Table } from "@wizeworks/silicaui-react";
import { listSize, listSort, OPERATOR_REQUEST_SORTS, pageRows, sortRows, type OperatorRequest, type OperatorRequestSort } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { IndexList } from "@tendline/ui/index-parts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { ListFoot, SortHead } from "@/components/list-parts";
import { RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { clock } from "@/lib/format";
import { requestState } from "@/lib/requests";

const w = consoleWords.tenant.requests;
const START = "-asked";
const COLUMNS: Record<OperatorRequestSort, SortColumn<OperatorRequestSort>> = {
  asked: { key: "asked", label: w.asked, holds: "date" },
  kind: { key: "kind", label: w.request, holds: "text" },
  by: { key: "by", label: w.by, holds: "text" },
  state: { key: "state", label: w.state, holds: "status" },
};
const head = (key: OperatorRequestSort) => <SortHead column={COLUMNS[key]} start={START} />;

/** TEN-06, D-161: the requests to suspend or resume this agency that are settled: when, which, who asked and how it ended. */
export async function PastRequests({ items, sort, page, size }: { items: OperatorRequest[]; sort: string | undefined; page: string | undefined; size: string | undefined }) {
  if (!items.length) return null;
  const c = await clock();
  const sorted = sortRows(items, listSort(sort, OPERATOR_REQUEST_SORTS, START), {
    asked: (r) => r.requestedAt,
    kind: (r) => consoleWords.requestKind[r.kind],
    by: (r) => r.requestedBy.name,
    state: (r) => consoleWords.requestState[r.state],
  });
  const { items: rows, page: at } = pageRows(sorted, page, listSize(size));
  return (
    <RecordSection id="requests" title={w.title} card={false}>
      <IndexList>
      <Card className="@container">
        <Table size="sm" stack="lg">
          <caption className="sr-only">{w.title}</caption>
          <thead>
            <tr>
              {head("asked")}
              {head("kind")}
              {head("by")}
              {head("state")}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row" className="whitespace-nowrap">{c.day(r.requestedAt)}</th>
                <td data-label={w.request}>{consoleWords.requestKind[r.kind]}</td>
                <td data-label={w.by}>{r.requestedBy.name}</td>
                <td className="@max-lg:basis-full">
                  <span className="flex flex-col items-start gap-0.5 @max-lg:flex-row @max-lg:flex-wrap @max-lg:items-center @max-lg:gap-2">
                    <StateLabel {...requestState(r)} />
                    {r.decidedBy && r.decidedAt && <span className="text-sm text-secondary">{w.decided(r.decidedBy.name, c.day(r.decidedAt))}</span>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <ListFoot page={at} total={sorted.length} />
      </IndexList>
    </RecordSection>
  );
}
