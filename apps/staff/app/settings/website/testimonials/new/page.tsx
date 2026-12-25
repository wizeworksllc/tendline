import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MAX_TESTIMONIALS } from "@tendline/contracts";
import { PageModal } from "@/components/page-modal";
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
    <PageModal back="/settings/website" title={w.add} sub={w.addText}>
      <TestimonialForm quote={null} />
    </PageModal>
  );
}
