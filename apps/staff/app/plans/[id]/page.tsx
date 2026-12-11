import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { roleCan } from "@tendline/contracts";
import { getBranding } from "@/lib/api";
import { currentUser } from "@/lib/session";
import { getContacts, listStaff } from "@/app/clients/data";

import { getPlan, people } from "../data";
import { PlanRecord } from "../plan-record";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";

interface Props {
  params: Promise<{ id: string }>;
}

// The tab title stays generic: the client's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.plans.pageTitle };
}

export default async function PlanPage({ params }: Props) {
  const plan = await getPlan((await params).id);
  if (!plan) notFound();
  const roles = (await currentUser())?.roles ?? [];
  const can = { write: roleCan(roles, "plans", "write"), sign: roleCan(roles, "signatures", "write") };
  // The signer list is only picked from while a draft can be changed by this reader.
  const pick = plan.status === "draft" && can.sign;
  const [index, bcbas, branding, contacts] = await Promise.all([pick ? people() : null, pick ? listStaff("bcba") : [], getBranding(), pick ? getContacts(plan.client.id) : null]);
  return (
    <PlanRecord
      plan={plan}
      today={await readerToday()}
      staff={index?.staff.filter((s) => s.active) ?? []}
      bcbaIds={bcbas.map((b) => b.id)}
      contacts={contacts?.items ?? []}
      branding={branding}
      can={can}
    />
  );
}
