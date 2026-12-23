import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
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
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages.website.label, href: "/settings/website" }, { label: title }]} />
      <PageHeader title={title} description={s.website.testimonials.editText} />
      <TestimonialForm quote={quote} />
    </div>
  );
}
