import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MAX_TESTIMONIALS } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { getWebsite } from "../../data";
import { TestimonialForm } from "../../testimonials";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.website.testimonials.add };
}

/** WEB-15 (D-131, form pages): a new quote. Not offered once the website holds as many as it can. */
export default async function NewTestimonialPage() {
  const [website, { t }] = await Promise.all([getWebsite(), getWords()]);
  if (website.testimonials.length >= MAX_TESTIMONIALS) notFound();
  const w = t.settings.website.testimonials;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages.website.label, href: "/settings/website" }, { label: w.add }]} />
      <PageHeader title={w.add} description={w.addText} />
      <TestimonialForm quote={null} />
    </div>
  );
}
