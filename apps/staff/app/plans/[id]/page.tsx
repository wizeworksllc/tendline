import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { roleCan } from "@tendline/contracts";
import { getBranding } from "@/lib/api";
import { currentUser } from "@/lib/session";
import { getContacts, listStaff } from "@/app/individuals/data";

import { getPlan, people, planReviewers } from "../data";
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
  const user = await currentUser();
  const roles = user?.roles ?? [];
  const can = { write: roleCan(roles, "plans", "write"), sign: roleCan(roles, "signatures", "write") };
  // The signer list is only picked from while a draft can be changed by this reader.
  const pick = plan.status === "draft" && can.sign;
  // CLIENT-02: the reviewer list is read only while this reader may ask for a review.
  const ask = plan.status === "draft" && can.write && (!plan.review || plan.review.state === "returned") && plan.review?.reviewer.id !== user?.id;
  const [index, bcbas, branding, contacts, reviewers] = await Promise.all([
    pick ? people() : null,
    pick ? listStaff("bcba") : [],
    getBranding(),
    pick ? getContacts(plan.client.id) : null,
    ask ? planReviewers(plan.id) : null,
  ]);
  return (
    <PlanRecord
      plan={plan}
      today={await readerToday()}
      staff={index?.staff.filter((s) => s.active) ?? []}
      bcbaIds={bcbas.map((b) => b.id)}
      contacts={contacts?.items ?? []}
      branding={branding}
      can={can}
      me={user?.id ?? null}
      reviewers={reviewers?.items ?? null}
    />
  );
}
