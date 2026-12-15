import { Blockquote, BlockquoteCite } from "@wizeworks/silicaui-react";
import type { Testimonial } from "@tendline/contracts";
import type { Lang, Terms } from "@tendline/i18n";

/**
 * WEB-15: one testimonial: the words, then who said them (the name they
 * agreed to, and their role), and the service they are about when asked.
 */
export function Quote({ quote, lang, terms, showService = false }: { quote: Testimonial; lang: Lang; terms: Terms; showService?: boolean }) {
  const role = terms.testimonialRole[quote.role];
  return (
    <Blockquote className="flex h-full flex-col justify-between gap-4 rounded-box border border-base-300 bg-base-100 p-6">
      <p className="text-lg">{`“${quote.quote[lang]}”`}</p>
      <BlockquoteCite className="flex flex-col gap-0.5">
        <span>{quote.name ? `${quote.name}, ${role}` : role}</span>
        {showService && quote.service && <span className="text-sm text-secondary">{terms.serviceLong[quote.service]}</span>}
      </BlockquoteCite>
    </Blockquote>
  );
}
