import type { Metadata } from "next";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { Lock } from "@tendline/ui/icons";
import { getBranding, getSite } from "@/lib/api";
import { words } from "@/lib/lang";
import { notFound } from "next/navigation";
import { takesReferrals } from "@/lib/referral";
import { ReferralForm } from "./referral-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.referralTitle };
}

/** REF-01, WEB-03: the public referral form, with what happens next beside it. */
export default async function ReferralPage() {
  const [branding, site, { t, terms, lang }] = await Promise.all([getBranding(), getSite(), words()]);
  if (!takesReferrals(site)) notFound();
  return (
    <section className="py-10 sm:py-12">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-5 sm:px-8">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <Heading level={1}>{t.referralTitle}</Heading>
          <p className="text-lg text-secondary">{t.referralLede}</p>
        </div>
        <div className="flex flex-wrap items-start gap-8">
          <ReferralForm
            lang={lang}
            centers={site.regionalCenters.map((c) => ({ id: c.id, name: c.name }))}
            services={site.services.filter((s) => s.codes.length > 0).map((s) => ({ kind: s.kind, label: terms.serviceLong[s.kind] }))}
            languages={terms.language}
            urgencies={terms.referralUrgency}
            risks={terms.referralRisk}
            livings={terms.livingSituation}
            guardianRoles={terms.guardianRole}
          />
          <aside className="flex min-w-0 flex-[1_1_18rem] flex-col gap-4 lg:sticky lg:top-6">
            <Card>
              <CardBody className="gap-2.5">
              <Heading level={2} size={5}>{t.nextTitle}</Heading>
              <ol className="flex list-decimal flex-col gap-2 pl-5 text-secondary">
                {t.nextSteps.map((s) => <li key={s}>{s}</li>)}
              </ol>
              </CardBody>
            </Card>
            <p className="flex gap-3 rounded-box bg-primary/10 p-5 text-sm">
              <Lock aria-hidden className="size-5 shrink-0 text-primary" />
              {t.secure}
            </p>
            <p className="text-sm">{t.atRisk(branding?.crisisLineNumber ?? null)}</p>
          </aside>
        </div>
      </div>
    </section>
  );
}
