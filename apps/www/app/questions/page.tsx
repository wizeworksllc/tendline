import { Heading, Text } from "@wizeworks/silicaui-react";
import { Band } from "@/components/band";
import { ContactBand } from "@/components/contact-band";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import { questionsContent as c } from "@/content/questions";
import { questions } from "@/lib/pages";
import { faqPage, pageGraph, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(questions);

const slug = (q: string) => q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/**
 * MKT-04: every answer is on the page and open, never behind a click, so
 * people, search engines and AI answer engines all read the same words. Each
 * question has its own anchor, so an answer can be linked to directly.
 */
export default function QuestionsPage() {
  const faq = c.sections.faq.items;
  return (
    <>
      <JsonLd data={pageGraph(questions, [faqPage(questions, faq)])} />
      <PageHero h1={c.h1} lead={c.lead} />

      <Band tone="white" label="faq-heading">
        <Heading id="faq-heading" level={2} className="sr-only">{c.sections.faq.heading}</Heading>
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[16rem_1fr]">
          <nav aria-label="Questions on this page" className="hidden lg:block">
            <ul className="sticky top-24 flex flex-col gap-2 text-sm">
              {faq.map((q) => <li key={q.title}><a href={`#${slug(q.title)}`} className="link link-hover">{q.title}</a></li>)}
            </ul>
          </nav>
          <div className="flex max-w-3xl flex-col gap-10">
            {faq.map((q) => (
              <section key={q.title} id={slug(q.title)} aria-labelledby={`${slug(q.title)}-q`} className="flex flex-col gap-3 border-t-2 border-base-content pt-5">
                <Heading id={`${slug(q.title)}-q`} level={3} size={4}>{q.title}</Heading>
                <Text>{q.text}</Text>
              </section>
            ))}
          </div>
        </div>
      </Band>

      <ContactBand />
    </>
  );
}
