import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { PortalPlan } from "@tendline/contracts";
import { READING, TopBar } from "@/components/top-bar";
import { apiJson } from "@/lib/api";
import { longDay } from "@/lib/format";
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

/**
 * PORTAL-03: sign a plan with a typed name and a drawn signature, after what they agree to and what changed in this
 * version. D-131, a form page: the breadcrumb (from 1024 px), the task as the title, one column.
 */
export default async function SignPage({ params }: Params) {
  const me = await signedIn();
  const plan = await apiJson<PortalPlan>(`/portal/plans/${(await params).id}`);
  if (!plan) notFound();
  // Signed already, or not theirs to sign: the plan page says so.
  if (!plan.mySigner) redirect(`/plans/${plan.id}`);
  const { lang, t } = await words(me);
  const agree = t.signAgree(plan.client.name);
  // PORTAL-03: the day staff asked them to sign by, when they chose one.
  const ask = plan.signBy ? t.signByAsk(plan.bcba, longDay(plan.signBy, lang, new Date().toISOString().slice(0, 10))) : null;
  return (
    <>
      <TopBar
        back={{ href: `/plans/${plan.id}`, label: t.back }}
        crumbs={[{ label: t.home, href: "/" }, { label: plan.title, href: `/plans/${plan.id}` }, { label: t.sign }]}
        title={t.signTitle(plan.title)}
        className={READING}
      />
      <SignForm
        lang={lang}
        planId={plan.id}
        signerId={plan.mySigner.id}
        sub={`${plan.client.name} · ${t.version(plan.version)}`}
        // P06: version 1 has nothing that changed. From version 2, the sections that did.
        changes={plan.version > 1 && plan.changes ? plan.changes.sections : null}
        agree={agree}
        ask={ask}
      />
    </>
  );
}
