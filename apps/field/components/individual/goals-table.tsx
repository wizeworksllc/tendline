import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { MyClientGoal } from "@tendline/contracts";
import { RowShown } from "@tendline/ui/list-rows";
import { SortHead } from "@/components/list-parts";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { GOAL_START, goalColumns, goalHow, goalTrend } from "@/lib/individual";
import { TrendLine } from "./trend-line";

/**
 * GOAL-04, D-161: the goals: what is measured and its target, the last score with its day, and its state, in the office's words. A row
 * opens the goal's own page, with its chart and every value. short: the first few on Overview, with no sorting.
 */
export function GoalsTable({ id, goals, words, short = false }: { id: string; goals: MyClientGoal[]; words: Words; short?: boolean }) {
  const { t, f, terms } = words;
  const w = t.clients.goals;
  const columns = goalColumns(words);
  const head = (key: keyof typeof columns) => (short ? <th scope="col" className="whitespace-nowrap">{columns[key].label}</th> : <SortHead column={columns[key]} start={GOAL_START} />);
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("name")}
            {!short && <th scope="col" className="@max-3xl:hidden">{w.lastVisits}</th>}
            {head("last")}
            {head("state")}
            <RowOpenHead label={w.open} />
          </tr>
        </thead>
        <tbody>
          {goals.map((g) => {
            const trend = goalTrend(g, words);
            const last = g.points.at(-1);
            return (
              <RowShown key={g.id} id={g.id}>
                <tr className={`row-link-host ${ROW_ROOM}`}>
                  <th scope="row" className="w-full font-normal @max-xl:min-w-0 @max-xl:flex-1">
                    <span className="flex min-w-0 flex-col">
                      <Link href={`/individuals/${id}/goals/${g.id}`} className="row-link font-semibold">{g.name}</Link>
                      <span className="text-sm text-secondary @max-xl:hidden">{goalHow(g, words)}</span>
                    </span>
                  </th>
                  {!short && (
                    <td className="@max-3xl:hidden">
                      {trend?.then && <TrendLine points={trend.points} label={w.trend(g.name, trend.points.length, trend.then.amount, trend.now)} />}
                    </td>
                  )}
                  <td className="whitespace-nowrap tabular-nums @max-xl:order-2 @max-xl:basis-full">
                    {trend && last ? (
                      <span className="flex flex-col @max-xl:flex-row @max-xl:gap-2 @max-xl:text-sm @max-xl:text-secondary">
                        <span className="font-semibold @max-xl:font-normal">
                          <span className="@xl:hidden">{w.lastScore} </span>
                          {trend.now}
                        </span>
                        <span className="text-sm text-secondary">{f.monthDay(last.day)}</span>
                      </span>
                    ) : (
                      <span className="text-sm text-secondary">{w.noValues}</span>
                    )}
                  </td>
                  <td className="@max-xl:order-1"><StateLabel text={g.status === "active" && g.reached ? w.reached : terms.goalStatus[g.status]} tone={g.status === "met" || g.reached ? "ok" : "muted"} /></td>
                  <RowOpen />
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
