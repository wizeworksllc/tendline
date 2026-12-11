import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { PortalPlan } from "@tendline/contracts";
import { TopBar } from "@/components/top-bar";
import { apiJson } from "@/lib/api";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { SignForm } from "./sign-form";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const me = await signedIn();
  const plan = await apiJson<PortalPlan>(`/portal/plans/${(await params).id}`);
  const { t } = await words(me);
  return { title: plan ? t.signTitle(plan.title) : t.sign };
}

/** PORTAL-03: sign a plan with a typed name and a drawn signature. */
export default async function SignPage({ params }: Params) {
  const me = await signedIn();
  const plan = await apiJson<PortalPlan>(`/portal/plans/${(await params).id}`);
  if (!plan) notFound();
  // Signed already, or not theirs to sign: the plan page says so.
  if (!plan.mySigner) redirect(`/plans/${plan.id}`);
  const { lang, t } = await words(me);
  return (
    <>
      <TopBar back={{ href: `/plans/${plan.id}`, label: t.back }} title={t.signTitle(plan.title)} />
      <SignForm
        lang={lang}
        planId={plan.id}
        signerId={plan.mySigner.id}
        heading={plan.title}
        sub={`${plan.client.name} · ${t.version(plan.version)}`}
        agree={t.signAgree(plan.client.name)}
      />
    </>
  );
}
