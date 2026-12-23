import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, Table } from "@wizeworks/silicaui-react";
import { MY_CLIENT_GOAL_MONTHS } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { person, personGoals } from "@/app/individuals/data";
import { CardHead } from "@/components/card-head";
import { GoalCard } from "@/components/individual/goal-card";
import { RecordHeader, RecordPage } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { clientName } from "@/lib/format";
import { goalHow } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { goalAmount } from "@/lib/visit-record";

export async function generateMetadata() {
  return { title: (await getWords()).t.clients.goals.title };
}

/** GOAL-03, VISIT-23, D-131: every value of one goal, with the note of the visit it came from. */
export default async function GoalPage({ params }: { params: Promise<{ id: string; goalId: string }> }) {
  const { id, goalId } = await params;
  const [k, goals, { t, f }] = await Promise.all([person(id), personGoals(id), getWords()]);
  const g = goals.items.find((x) => x.id === goalId);
  if (!g) notFound();
  const w = t.clients.goals;
  const here = `/individuals/${id}/goals/${goalId}`;
  const outOf = g.method === "trials" ? w.chart.ofTrials : g.method === "rate" ? (n: number) => t.visit.record.minutes(f.number(n)) : null;
  const name = clientName(k.client);
  return (
    <RecordPage titleId="goal-name" crumbs={[{ label: t.clients.title, href: "/individuals" }, { label: name, href: `/individuals/${id}/goals` }, { label: g.name }]}>
      <RecordHeader
        titleId="goal-name"
        title={g.name}
        badge={g.metOn && <StateLabel text={w.metOn(f.date(g.metOn))} tone="ok" />}
        facts={[name, goalHow(g, { t, f })].join(" · ")}
      />
      <div className="flex min-w-0 flex-col gap-page lg:max-w-4xl">
        <GoalCard goal={g} named={false} />
        {g.points.length > 0 && (
          <Card className="card-table">
            <CardBody className="gap-0.5 pb-1">
              <CardHead title={w.values} />
              <p className="text-sm text-secondary">{w.valuesText(MY_CLIENT_GOAL_MONTHS)}</p>
            </CardBody>
            <Table size="sm">
              <thead>
                <tr>
                  <th scope="col">{w.day}</th>
                  <th scope="col" className="text-right">{w.value}</th>
                  {outOf && <th scope="col" className="text-right">{w.of}</th>}
                  <th scope="col" className="w-0 ps-0"><span className="sr-only">{w.openNote}</span></th>
                </tr>
              </thead>
              <tbody>
                {g.points.toReversed().map((p) => (
                  <tr key={p.visitId} className={p.noteId ? "row-link-host" : undefined}>
                    <th scope="row" className="font-normal whitespace-nowrap">
                      {p.noteId ? <Link href={`/notes/${p.noteId}?from=${here}`} className="row-link font-normal text-base-content no-underline">{f.label(f.shortDay(p.day))}</Link> : f.label(f.shortDay(p.day))}
                    </th>
                    <td className="text-right font-semibold whitespace-nowrap tabular-nums">{goalAmount(g.method, p.value, { t, f })}</td>
                    {outOf && <td className="text-right whitespace-nowrap text-secondary tabular-nums">{p.of === null ? "" : outOf(p.of)}</td>}
                    <td className="ps-0">{p.noteId && <ChevronRight aria-hidden className="size-4 text-secondary" />}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
      </div>
    </RecordPage>
  );
}
