import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { getWebsite } from "../../../data";
import { TestimonialForm } from "../../../testimonials";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.website.testimonials.heading };
}

/** WEB-15 (D-131, form pages): change one quote. The address holds the quote's ID only, never who said it. */
export default async function EditTestimonialPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, website, { t, terms }] = await Promise.all([params, getWebsite(), getWords()]);
  const quote = website.testimonials.find((q) => q.id === id);
  if (!quote) notFound();
  const s = t.settings;
  const title = s.editNamed(s.website.testimonials.title(quote.name ?? terms.testimonialRole[quote.role]));
  return (
    <PageModal back="/settings/website" title={title} sub={s.website.testimonials.editText}>
      <TestimonialForm quote={quote} />
    </PageModal>
  );
}
