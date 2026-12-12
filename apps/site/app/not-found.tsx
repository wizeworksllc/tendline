import type { Metadata } from "next";
import { Heading } from "@wizeworks/silicaui-react";
import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { getSite } from "@/lib/api";
import { words } from "@/lib/lang";
import { takesReferrals } from "@/lib/referral";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.notFoundTitle };
}

/** Any address the website does not have, inside the normal frame so the visitor can go on. */
export default async function NotFound() {
  const [{ t }, site] = await Promise.all([words(), getSite()]);
  return (
    <SiteFrame>
      <section className="py-16 sm:py-24">
        <div className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 px-5 sm:px-8">
          <Heading level={1}>{t.notFoundTitle}</Heading>
          <p className="text-lg text-secondary">{t.notFoundBody}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/" className="btn btn-primary">{t.backHome}</Link>
            {takesReferrals(site) && <Link href="/referral" className="btn">{t.makeReferral}</Link>}
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
