import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { PortalPlan } from "@tendline/contracts";
import { FormColumn } from "@/components/record-parts";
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
  // D-131, a form page: the breadcrumb (from 1024 px), the task as the title and one line, then one column with
  // Cancel and Send request at its end.
  return (
    <>
      <TopBar
        back={{ href: `/plans/${plan.id}`, label: t.back }}
        crumbs={[{ label: t.home, href: "/" }, { label: plan.title, href: `/plans/${plan.id}` }, { label: t.askChange }]}
        title={t.changeTitle(plan.title)}
        className={READING}
      />
      <main className={`${PAGE} ${READING}`}>
        <FormColumn>
          <div className="flex flex-col gap-1">
            <p className="max-w-prose text-sm text-secondary md:text-base">
              <span className="font-semibold text-base-content">{plan.client.name}</span> · {t.version(plan.version)}
            </p>
            <p className="max-w-prose">{t.askChangeText}</p>
          </div>
          <ChangeForm lang={lang} planId={plan.id} />
        </FormColumn>
      </main>
    </>
  );
}
