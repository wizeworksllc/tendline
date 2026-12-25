import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { PortalPlan } from "@tendline/contracts";
import { PageModal } from "@/components/page-modal";
import { apiJson } from "@/lib/api";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { ChangeForm } from "./change-form";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const me = await signedIn();
  const plan = await apiJson<PortalPlan>(`/portal/plans/${(await params).id}`);
  const { t } = await words(me);
  return { title: plan ? t.changeTitle(plan.title) : t.askChange };
}

/** PORTAL-03: a signer asks for a change instead of signing. One open request at a time. */
export default async function ChangePage({ params }: Params) {
  const me = await signedIn();
  const plan = await apiJson<PortalPlan>(`/portal/plans/${(await params).id}`);
  if (!plan) notFound();
  // Not theirs to sign, or already asked: the plan page says so.
  if (!plan.mySigner || plan.myChange) redirect(`/plans/${plan.id}`);
  const { lang, t } = await words(me);
  return (
    <PageModal back={`/plans/${plan.id}`} lang={lang} size="short" title={t.changeTitle(plan.title)} sub={`${plan.client.name} · ${t.version(plan.version)}`}>
      <ChangeForm lang={lang} planId={plan.id} />
    </PageModal>
  );
}
