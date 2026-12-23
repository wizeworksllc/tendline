import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getClient, getGoal } from "../../../../../data";
import { GoalForm } from "../../../../forms";
import { FormFrame } from "../../../form-frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clinical.goals.editPage };
}

/** GOAL-01 (D-131): change a goal on its own page. A new target is marked on its chart from today. */
export default async function EditGoalPage({ params }: { params: Promise<{ id: string; goalId: string }> }) {
  const { id, goalId } = await params;
  const [client, d, can, { t, terms }] = await Promise.all([getClient(id), getGoal(goalId, 6), rights(), getWords()]);
  if (!client || !d || d.client.id !== id || !can.goals) notFound();
  const w = t.clinical.goals;
  return (
    <FormFrame client={client} tab={{ label: terms.clientTab.goals, href: `/individuals/${client.id}/goals` }} title={w.editTitle(d.goal.name)} lede={w.editText}>
      <GoalForm clientId={client.id} goal={d.goal} services={client.services} hasData={d.hasData} />
    </FormFrame>
  );
}
