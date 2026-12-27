import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { ClientGoals } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { goalTone, goalValue } from "@/lib/goals";
import { getWords } from "@/lib/lang";
import { FamilySwitch } from "./(record)/goals/goal-dialogs";

// slop-ok: the columns of this one table
export const GOAL_KEYS = ["goal", "method", "last", "visits", "status"] as const;
export type GoalKey = (typeof GOAL_KEYS)[number];
export const GOALS_START = "status";

export function goalColumns(t: StaffWords): Record<GoalKey, SortColumn<GoalKey>> {
  const w = t.clinical.goals;
  return {
    goal: { key: "goal", label: w.name, holds: "text" },
    method: { key: "method", label: w.method, holds: "text" },
    last: { key: "last", label: w.last, holds: "date" },
    visits: { key: "visits", label: w.visits, holds: "number" },
    status: { key: "status", label: w.status, holds: "status" },
  };
}

/** GOAL-01, D-161: an individual's goals. short: Overview's few: the target under the name, and no sorting. */
export async function GoalsTable({ clientId, items, canWrite, short = false }: { clientId: string; items: ClientGoals["items"]; canWrite: boolean; short?: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.clinical.goals;
  const columns = goalColumns(t);
  const head = (key: GoalKey, className?: string) =>
    short ? <th scope="col" className={className}>{columns[key].label}</th> : <SortHead column={columns[key]} start={GOALS_START} {...(className ? { className } : {})} />;
  return (
    <Card>
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.pageTitle}</caption>
        <thead>
          <tr>
            {head("goal")}
            {!short && head("method", "@xl:@max-5xl:hidden")}
            {!short && <th scope="col">{w.target}</th>}
            {head("last", "whitespace-nowrap")}
            {!short && head("visits", "text-end @xl:@max-4xl:hidden")}
            {head("status")}
            {!short && <th scope="col">{w.family}</th>}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((g) => {
            const target = w.targetLine(goalValue(g.target, g.method, terms), g.direction);
            return (
              <RowShown key={g.id} id={g.id}>
                <tr className="row-link-host">
                  <th scope="row" className="w-full font-normal @max-xl:basis-full">
                    <Link href={`/individuals/${clientId}/goals/${g.id}`} className="row-link font-semibold">{g.name}</Link>
                    <span className="block text-sm text-secondary">{short ? target : terms.service[g.service]}</span>
                  </th>
                  {!short && <td data-label={w.method} className="whitespace-nowrap @xl:@max-5xl:hidden">{terms.goalMethod[g.method]}</td>}
                  {!short && <td data-label={w.target} className="whitespace-nowrap tabular-nums">{target}</td>}
                  <td data-label={w.last} className="whitespace-nowrap tabular-nums">
                    {g.last ? (
                      <span className="inline-flex flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                        <span className="font-semibold">{goalValue(g.last.value, g.method, terms)}</span>
                        <span className="text-sm text-secondary">{f.dateShort(g.last.day)}</span>
                      </span>
                    ) : (
                      <span className="text-secondary">{t.common.none}</span>
                    )}
                  </td>
                  {!short && <td data-label={w.visits} className="text-end tabular-nums @xl:@max-4xl:hidden">{g.points}</td>}
                  <td>
                    <StateLabel tone={goalTone(g)} text={g.status === "active" && g.reached ? w.reached : terms.goalStatus[g.status]} />
                  </td>
                  {/* GOAL-06: the BCBA, Owner and Operations switch it; anyone else reads where it stands. */}
                  {!short && (
                    <td data-label={w.family}>
                      {canWrite ? <span className="row-link-over inline-flex"><FamilySwitch clientId={clientId} goal={g} /></span> : <StateLabel text={g.shownToFamily ? w.shown : w.staffOnly} tone="muted" />}
                    </td>
                  )}
                  <OpenCell />
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
