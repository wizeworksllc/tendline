import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { PortalPlan } from "@tendline/contracts";
import { PAGE, READING, TopBar } from "@/components/top-bar";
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
    <>
      <TopBar back={{ href: `/plans/${plan.id}`, label: t.back }} title={t.changeTitle(plan.title)} className={READING} />
      {/* A form column about 640 px wide, like the sign page's. */}
      <main className={`${PAGE} ${READING} flex flex-col gap-4 pb-40 md:pb-12 [&>*]:max-w-2xl`}>
        <div className="flex flex-col gap-0.5">
          <span className="text-xl font-semibold">{plan.client.name}</span>
          <span className="text-sm text-secondary">{t.version(plan.version)}</span>
        </div>
        <p>{t.askChangeText}</p>
        <ChangeForm lang={lang} planId={plan.id} />
      </main>
    </>
  );
}
