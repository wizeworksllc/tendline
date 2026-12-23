import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { GOAL_PERIODS, type GoalPeriod } from "@tendline/contracts";
import { ChevronLeft, Target } from "@tendline/ui/icons";
import { Definitions } from "@/components/definitions";
import { RecordColumns } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { goalTone, goalValue } from "@/lib/goals";
import { rights } from "@/lib/rights";
import { getGoal } from "../../../../data";
import { RangePills } from "../../../range-pills";
import { GoalStatusButton } from "../goal-dialogs";
import { GoalChart } from "./goal-chart";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clinical.goals.detailTitle };
}

/** GOAL-03, GOAL-04 (D-72): one goal, its chart over a period, its values and its changes. D-131: its facts beside them. */
export default async function GoalPage({ params, searchParams }: { params: Promise<{ id: string; goalId: string }>; searchParams: Promise<{ months?: string }> }) {
  const [{ id, goalId }, sp] = await Promise.all([params, searchParams]);
  const asked = Number(sp.months ?? "6");
  const months: GoalPeriod = (GOAL_PERIODS as readonly number[]).includes(asked) ? (asked as GoalPeriod) : 6;
  const [d, can] = await Promise.all([getGoal(goalId, months), rights()]);
  if (!d || d.client.id !== id) notFound();
  const { t, terms, f } = await getWords();
  const w = t.clinical.goals;
  const g = d.goal;
  const base = `/individuals/${id}/goals/${g.id}`;
  const value = (v: number) => goalValue(v, g.method, terms);
  const from = d.from ?? d.points[0]?.day ?? g.addedOn;
  // Only trials and rates are out of something; a count or a time has nothing to show there.
  const hasOf = g.method === "trials" || g.method === "rate";
  const of = (n: number | null) => (n === null ? "–" : g.method === "trials" ? w.ofTrials(n) : g.method === "rate" ? w.ofMinutes(n) : "–");
  const facts: Array<[string, React.ReactNode]> = [
    [w.measure, g.measure],
    [w.method, terms.goalMethod[g.method]],
    [w.service, terms.service[g.service]],
    [w.target, w.targetLine(value(g.target), g.direction)],
    [w.metAfter, String(g.metAfter)],
    [w.added, f.date(g.addedOn)],
  ];
  const others: Array<"paused" | "active" | "met"> = g.status === "active" ? ["paused", "met"] : g.status === "paused" ? ["active", "met"] : ["active"];

  return (
    <div className="flex flex-col gap-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Link href={`/individuals/${id}/goals`} className="link link-hover inline-flex items-center gap-1 text-sm">
            <ChevronLeft aria-hidden className="size-4" />
            {w.back}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Heading level={2} size={4}>{g.name}</Heading>
            <StateLabel tone={goalTone({ status: g.status, reached: d.reached })} text={g.status === "active" && d.reached ? w.reached : terms.goalStatus[g.status]} />
          </div>
        </div>
        {can.goals && (
          <div className="flex flex-wrap gap-2">
            <Link href={`${base}/edit`} className="btn">{w.edit}</Link>
            {others.map((to) => (
              <GoalStatusButton key={to} clientId={id} goal={g} to={to} />
            ))}
          </div>
        )}
      </div>

      <RecordColumns
        main={
          <>
            <Card>
              <CardBody className="gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Heading level={3} size={6}>{w.chart}</Heading>
                  <RangePills pairs label={w.period} options={GOAL_PERIODS.map((m) => ({ label: w.months(m), href: `${base}?months=${m}`, current: m === months }))} />
                </div>
                {d.points.length ? (
                  <GoalChart name={g.name} points={d.points} changes={d.changes} target={g.target} direction={g.direction} method={g.method} from={from} to={d.today} />
                ) : (
                  <EmptyState icon={<Target aria-hidden />} title={w.noData} description={w.noDataText} />
                )}
              </CardBody>
            </Card>

            {d.points.length > 0 && (
              <section aria-labelledby="goal-values" className="@container flex flex-col gap-3">
                <Heading level={3} size={6} id="goal-values">{w.values}</Heading>
                <Card>
                  <Table size="sm" stack="xl">
                    <thead>
                      <tr>
                        <th scope="col">{w.day}</th>
                        <th scope="col" className={hasOf ? "text-end" : undefined}>{w.value}</th>
                        {hasOf && <th scope="col">{w.of}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {[...d.points].reverse().map((p) => (
                        <tr key={p.visitId} className="row-link-host">
                          <th scope="row" className="tabular-nums">
                            <Link href={`/visits/${p.visitId}`} className="link link-hover row-link">{f.date(p.day)}</Link>
                          </th>
                          <td data-label={w.value} className={hasOf ? "text-end tabular-nums" : "tabular-nums"}>{value(p.value)}</td>
                          {hasOf && <td data-label={w.of}>{of(p.of)}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card>
              </section>
            )}

            <section aria-labelledby="goal-changes" className="@container flex flex-col gap-3">
              <Heading level={3} size={6} id="goal-changes">{w.changes}</Heading>
              <Card>
                <Table size="sm" stack="xl">
                  <thead>
                    <tr>
                      <th scope="col">{w.day}</th>
                      <th scope="col">{w.changes}</th>
                      <th scope="col">{w.target}</th>
                      <th scope="col">{w.by}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...d.changes].reverse().map((c, i) => (
                      <tr key={`${c.on}-${i}`}>
                        <th scope="row" className="tabular-nums">{f.date(c.on)}</th>
                        <td data-label={w.changes}>{terms.goalChange[c.kind]}</td>
                        <td data-label={w.target} className="tabular-nums">{c.target === null ? "–" : value(c.target)}</td>
                        <td data-label={w.by}>{c.by ?? "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
            </section>
          </>
        }
        side={
          <section aria-labelledby="goal-facts" className="flex flex-col gap-3">
            <Heading level={3} size={6} id="goal-facts">{w.facts}</Heading>
            <Definitions layout="stack" rows={facts} />
          </section>
        }
      />
    </div>
  );
}
