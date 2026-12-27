import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { GOAL_STATUSES, listSort, sortRows } from "@tendline/contracts";
import { Target } from "@tendline/ui/icons";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { getClient, getGoals } from "../../../data";
import { GOAL_KEYS, goalColumns, GOALS_START, GoalsTable } from "../../goals-table";
import { HeldList } from "../../held-list";
import { ExportGoalsDialog } from "./goal-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clinical.goals.pageTitle };
}

/** Six months back from a day, for the export's first day. */
const sixMonthsBefore = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 6);
  return d.toISOString().slice(0, 10);
};

/** GOAL-01, GOAL-05 (D-72), GOAL-06 (D-87): the client's goals, each with its latest value and whether the family sees it, and the export. */
export default async function ClientGoalsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const [{ id }, { sort }] = await Promise.all([params, searchParams]);
  const [client, data, can] = await Promise.all([getClient(id), getGoals(id), rights()]);
  if (!client || !data) notFound();
  const today = await readerToday();
  const { t, terms } = await getWords();
  const w = t.clinical.goals;
  const open = client.status !== "discharged";
  const items = sortRows(data.items, listSort(sort, GOAL_KEYS, GOALS_START), {
    goal: (g) => g.name,
    method: (g) => terms.goalMethod[g.method],
    last: (g) => g.last?.day,
    visits: (g) => g.points,
    // The ones worked on first.
    status: (g) => GOAL_STATUSES.indexOf(g.status),
  });

  return (
    <div className="flex flex-col gap-page">
      <TabLede text={w.lede}>
        {data.items.length > 0 && <ExportGoalsDialog clientId={client.id} goals={data.items} from={sixMonthsBefore(today)} to={today} />}
        {/* D-131: a goal has seven fields, in a modal (D-152). */}
        {can.goals && open && <Link href={`/individuals/${client.id}/goals/new`} className="btn">{w.add}</Link>}
      </TabLede>

      {data.items.length ? (
        <HeldList
          rows={items.map((g) => ({ id: g.id, text: [g.name, g.measure, terms.service[g.service], terms.goalMethod[g.method]].join(" ") }))}
          find="findNote"
          columns={Object.values(goalColumns(t))}
          start={GOALS_START}
          noMatch={w.noMatch}
        >
          <GoalsTable clientId={client.id} items={items} canWrite={can.goals} />
        </HeldList>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Target aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
