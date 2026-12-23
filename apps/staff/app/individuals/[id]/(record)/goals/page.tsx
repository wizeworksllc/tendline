import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { Target } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { TabLede } from "@/components/tab-lede";
import { getWords } from "@/lib/lang";
import { goalTone, goalValue } from "@/lib/goals";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { getClient, getGoals } from "../../../data";
import { ExportGoalsDialog, FamilySwitch } from "./goal-dialogs";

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
export default async function ClientGoalsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, data, can] = await Promise.all([getClient(id), getGoals(id), rights()]);
  if (!client || !data) notFound();
  const today = await readerToday();
  const { t, terms, f } = await getWords();
  const w = t.clinical.goals;
  const open = client.status !== "discharged";

  return (
    <div className="flex flex-col gap-4">
      <TabLede text={w.lede}>
        {data.items.length > 0 && <ExportGoalsDialog clientId={client.id} goals={data.items} from={sixMonthsBefore(today)} to={today} />}
        {/* D-131: a goal has seven fields, so it is added on its own page. */}
        {can.goals && open && <Link href={`/individuals/${client.id}/goals/new`} className="btn">{w.add}</Link>}
      </TabLede>

      {data.items.length ? (
        <div className="@container">
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.name}</th>
                  <th scope="col">{w.method}</th>
                  <th scope="col">{w.target}</th>
                  <th scope="col">{w.last}</th>
                  <th scope="col" className="text-end">{w.visits}</th>
                  <th scope="col">{w.status}</th>
                  <th scope="col">{w.family}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((g) => (
                  <tr key={g.id} className="row-link-host">
                    <th scope="row">
                      <Link href={`/individuals/${client.id}/goals/${g.id}`} className="link link-hover row-link">{g.name}</Link>
                      <span className="block text-sm font-normal text-secondary">{terms.service[g.service]}</span>
                    </th>
                    <td data-label={w.method}>{terms.goalMethod[g.method]}</td>
                    <td data-label={w.target} className="tabular-nums">{w.targetLine(goalValue(g.target, g.method, terms), g.direction)}</td>
                    <td data-label={w.last} className="tabular-nums">
                      {g.last ? `${goalValue(g.last.value, g.method, terms)} · ${f.dateShort(g.last.day)}` : "–"}
                    </td>
                    <td data-label={w.visits} className="text-end tabular-nums">{g.points}</td>
                    <td>
                      <StateLabel tone={goalTone(g)} text={g.status === "active" && g.reached ? w.reached : terms.goalStatus[g.status]} />
                    </td>
                    {/* GOAL-06: the BCBA, Owner and Operations switch it; anyone else reads where it stands. */}
                    <td data-label={w.family}>
                      {can.goals ? <FamilySwitch clientId={client.id} goal={g} /> : <StateLabel text={g.shownToFamily ? w.shown : w.staffOnly} tone="muted" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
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
