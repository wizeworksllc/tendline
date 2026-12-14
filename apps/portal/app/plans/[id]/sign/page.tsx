import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { PortalPlan } from "@tendline/contracts";
import { ChangeItem } from "@/components/plan-changes";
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
 * PORTAL-03: sign a plan with a typed name and a drawn signature. From 1024 px
 * a side panel says what they agree to and what changed in this version.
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
  const aside = (
    <>
      <Card>
        <CardBody className="gap-2">
          <Heading level={2} size={6}>{t.agreeTitle}</Heading>
          {ask && <p className="text-sm font-semibold text-warning">{ask}</p>}
          <p className="text-sm">{agree}</p>
        </CardBody>
      </Card>
      {plan.changes && (
        <Card>
          <CardBody className="gap-1 pb-2">
            <Heading level={2} size={6}>{t.changesTitle}</Heading>
            {plan.changes.sections.length ? (
              <ul className="flex flex-col">
                {plan.changes.sections.map((c) => (
                  <ChangeItem key={c.key} change={c} t={t} />
                ))}
              </ul>
            ) : (
              <p className="py-1 text-sm">{t.noChanges}</p>
            )}
          </CardBody>
        </Card>
      )}
    </>
  );
  return (
    <>
      <TopBar back={{ href: `/plans/${plan.id}`, label: t.back }} title={t.signTitle(plan.title)} className={READING} />
      <SignForm
        lang={lang}
        planId={plan.id}
        signerId={plan.mySigner.id}
        heading={plan.title}
        sub={`${plan.client.name} · ${t.version(plan.version)}`}
        // P06: version 1 has nothing that changed. From version 2, the titles of the sections that did.
        changed={plan.version > 1 && plan.changes ? plan.changes.sections.map((c) => c.title) : null}
        agree={agree}
        ask={ask}
        aside={aside}
      />
    </>
  );
}
