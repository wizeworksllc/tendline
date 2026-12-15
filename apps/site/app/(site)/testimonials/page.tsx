import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Heading } from "@wizeworks/silicaui-react";
import { Quote } from "@/components/quote";
import { getSite } from "@/lib/api";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.testimonials };
}

/** WEB-15: every testimonial the agency shows, in its order, each with the service it is about. */
export default async function TestimonialsPage() {
  const [site, { lang, t, terms }] = await Promise.all([getSite(), words()]);
  const quotes = site.website.testimonials;
  if (quotes.length === 0) notFound();
  const block = site.website.blocks.find((b) => b.kind === "testimonials");

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 sm:px-8">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <Heading level={1}>{block?.title?.[lang] ?? t.testimonialsTitle}</Heading>
          <p className="text-lg text-secondary">{t.testimonialsLede}</p>
        </div>
        <ul className={`grid gap-4 sm:gap-5 ${quotes.length === 1 ? "max-w-xl" : quotes.length % 2 === 0 && quotes.length < 6 ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3"}`}>
          {quotes.map((q) => (
            <li key={q.id}>
              <Quote quote={q} lang={lang} terms={terms} showService />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
