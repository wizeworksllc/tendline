import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getClient } from "../../../../data";
import { GoalForm } from "../../../forms";
import { FormFrame } from "../../form-frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clinical.goals.add };
}

/** GOAL-01 (D-131): a goal has seven fields, so it is added on its own page. */
export default async function AddGoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, can, { t, terms }] = await Promise.all([getClient(id), rights(), getWords()]);
  if (!client || client.crisisOnly || client.status === "discharged" || !can.goals) notFound();
  const w = t.clinical.goals;
  return (
    <FormFrame client={client} tab={{ label: terms.clientTab.goals, href: `/individuals/${client.id}/goals` }} title={w.add} lede={w.addText}>
      <GoalForm clientId={client.id} goal={null} services={client.services} hasData={false} />
    </FormFrame>
  );
}
