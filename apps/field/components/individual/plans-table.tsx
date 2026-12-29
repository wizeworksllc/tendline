import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { listSort, MY_CLIENT_PLAN_SORTS, MY_CLIENT_PLAN_STAGES, sortRows, type MyClientPlans, type MyClientPlanSort } from "@tendline/contracts";
import type { FieldWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";

/** The plans in use come first. */
const PLAN_START: MyClientPlanSort = "state";
const planColumns = ({ t }: { t: Pick<FieldWords, "clients"> }): Record<MyClientPlanSort, SortColumn<MyClientPlanSort>> => ({
  title: { key: "title", label: t.clients.plans.plan, holds: "text" },
  state: { key: "state", label: t.clients.plans.state, holds: "status" },
});

/**
 * VISIT-15, D-161: the plans in use, and the versions being written or signed with the one to follow until then. Only a
 * plan in use opens. short: the first few beside Overview, with no sorting.
 */
export function PlansTable({ id, plans, sort, words, short = 0 }: { id: string; plans: MyClientPlans; sort?: string | undefined; words: Words; short?: number }) {
  const { t, f } = words;
  const w = t.clients.plans;
  const columns = planColumns(words);
  const rows = [
    ...plans.items.map((p) => ({ id: p.id, title: p.title, version: p.version, stage: "current" as const, text: p.finalOn && w.since(f.date(p.finalOn)) })),
    ...plans.coming.map((p) => ({ id: p.id, title: p.title, version: p.version, stage: p.stage, text: [p.stage === "draft" && p.by && w.writtenBy(p.by.split(" ")[0]!), p.inUse && w.useUntil(p.inUse)].filter(Boolean).join(" ") })),
  ];
  const sorted = sortRows(rows, listSort(sort, MY_CLIENT_PLAN_SORTS, PLAN_START), { title: (p) => p.title, state: (p) => MY_CLIENT_PLAN_STAGES.indexOf(p.stage) });
  const head = (key: MyClientPlanSort) => (short ? <th scope="col">{columns[key].label}</th> : <SortHead column={columns[key]} start={PLAN_START} />);
  return (
    <Card className="@container">
      <Table size="sm">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("title")}
            {head("state")}
            <RowOpenHead label={t.index.open} />
          </tr>
        </thead>
        <tbody>
          {(short ? sorted.slice(0, short) : sorted).map((p) => {
            const version = t.visit.plan.version(p.version);
            const open = p.stage === "current";
            return (
              <tr key={p.id} className={open ? `row-link-host ${ROW_ROOM}` : ROW_ROOM}>
                <th scope="row" className="w-full font-normal">
                  <span className="flex min-w-0 flex-col">
                    {open ? <Link href={`/plans/${p.id}?from=/individuals/${id}/plans`} className="row-link font-semibold">{p.title}</Link> : <span className="font-semibold">{p.title}</span>}
                    <span className="text-sm text-secondary">{!short && p.text ? `${version} · ${p.text}` : version}</span>
                  </span>
                </th>
                <td><StateLabel text={w[p.stage]} tone={open ? "ok" : "muted"} /></td>
                {open ? <RowOpen /> : <td className="w-px" />}
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
