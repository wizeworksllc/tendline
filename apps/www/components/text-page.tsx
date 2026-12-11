import { Heading, Text } from "@wizeworks/silicaui-react";
import { Band, Points, Ruled } from "@/components/band";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import type { PageContent } from "@/content/types";
import type { Page } from "@/lib/pages";
import { pageGraph } from "@/lib/seo";
import { site } from "@/lib/site";

/** A page of plain sections: privacy, accessibility. One reading column. */
export function TextPage({ page, content }: { page: Page; content: PageContent }) {
  return (
    <>
      <JsonLd data={pageGraph(page)} />
      <PageHero h1={content.h1} lead={content.lead} />
      <Band tone="white" label="sections-heading">
        <Heading id="sections-heading" level={2} className="sr-only">{page.label}</Heading>
        <div className="flex max-w-3xl flex-col gap-10">
          {Object.entries(content.sections).map(([key, s]) => (
            <section key={key} aria-labelledby={`s-${key}`} className="flex flex-col gap-3">
              <Heading id={`s-${key}`} level={3} size={4}>{s.heading}</Heading>
              {s.intro && <Text>{s.intro}</Text>}
              {s.points && <Points points={s.points} />}
              {s.items && <Ruled items={s.items} />}
            </section>
          ))}
          <p className="text-sm text-secondary">Last changed {new Date(`${site.updated}T12:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}.</p>
        </div>
      </Band>
    </>
  );
}
