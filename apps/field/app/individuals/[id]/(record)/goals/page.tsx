import Link from "next/link";
import { Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronRight, Target } from "@tendline/ui/icons";
import { personGoals } from "@/app/individuals/data";
import { CardHead } from "@/components/card-head";
import { GoalCard } from "@/components/individual/goal-card";
import { RecordGrid } from "@/components/individual/record-grid";
import { getWords } from "@/lib/lang";

/** GOAL-04, VISIT-23: a chart for each goal worked on now, and the goals already met. */
export default async function GoalsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [goals, { t, f }] = await Promise.all([personGoals(id), getWords()]);
  const w = t.clients.goals;
  const href = (goalId: string) => `/individuals/${id}/goals/${goalId}`;
  const active = goals.items.filter((g) => g.status === "active");
  const met = goals.items.filter((g) => g.status === "met");
  return (
    <RecordGrid
      side={
        met.length > 0 && (
          <Card>
            <CardBody className="gap-1">
              <CardHead title={w.met} />
              <List className="-mx-2">
                {met.map((g) => (
                  <ListRow key={g.id} className="row-link-host min-h-14 items-center gap-3 px-2 py-2">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <Link href={href(g.id)} className="row-link font-semibold text-base-content no-underline">{g.name}</Link>
                      {g.metOn && <span className="text-sm text-secondary">{w.metOn(f.date(g.metOn))}</span>}
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                  </ListRow>
                ))}
              </List>
            </CardBody>
          </Card>
        )
      }
    >
      {active.map((g) => (
        <GoalCard key={g.id} goal={g} href={href(g.id)} />
      ))}
      {active.length === 0 && (
        <Card>
          <CardBody>
            <EmptyState icon={<Target aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        </Card>
      )}
    </RecordGrid>
  );
}
