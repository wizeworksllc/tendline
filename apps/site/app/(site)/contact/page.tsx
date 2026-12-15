import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { getBranding, getSite } from "@/lib/api";
import { words } from "@/lib/lang";
import { takesReferrals } from "@/lib/referral";
import { ContactForm } from "./contact-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.contactPage.title };
}

/**
 * WEB-16: the contact page. A message form, with the crisis line and the
 * referral form beside it. Every other way to reach the agency is in the
 * footer under it.
 */
export default async function ContactPage() {
  const [branding, site, { t, terms, lang }] = await Promise.all([getBranding(), getSite(), words()]);
  const c = t.contactPage;
  return (
    <section className="py-10 sm:py-12">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-5 sm:px-8">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <Heading level={1}>{c.title}</Heading>
          <p className="text-lg text-secondary">{c.lede}</p>
        </div>
        <div className="flex flex-wrap items-start gap-8">
          <ContactForm lang={lang} topics={terms.messageTopic} />
          <aside className="flex min-w-0 flex-[1_1_18rem] flex-col gap-4 lg:sticky lg:top-6">
            {takesReferrals(site) && (
              <Card>
                <CardBody className="gap-2.5">
                  <Heading level={2} size={5}>{c.referralTitle}</Heading>
                  <p className="text-secondary">{c.referralBody}</p>
                  <Link href="/referral" className="btn btn-primary self-start">{t.makeReferral}</Link>
                </CardBody>
              </Card>
            )}
            <p className="rounded-box bg-error/10 p-5 text-sm">{t.atRisk(branding?.crisisLineNumber ?? null)}</p>
          </aside>
        </div>
      </div>
    </section>
  );
}
