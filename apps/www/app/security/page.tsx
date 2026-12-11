import { Heading, Text } from "@wizeworks/silicaui-react";
import { Band, Points, Ruled } from "@/components/band";
import { ContactBand } from "@/components/contact-band";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import { securityContent as c } from "@/content/security";
import { security } from "@/lib/pages";
import { photos } from "@/lib/photos";
import { pageGraph, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(security);

/** MKT-01: how Tendline protects client data, one plain section per safeguard. */
export default function SecurityPage() {
  const sections = Object.entries(c.sections);
  return (
    <>
      <JsonLd data={pageGraph(security)} />
      <PageHero h1={c.h1} lead={c.lead} photo={photos.workingOnALaptop}>
        <p className="text-secondary">A Business Associate Agreement is signed with every agency before real client data is loaded.</p>
      </PageHero>

      <Band tone="white" label="safeguards-heading">
        <Heading id="safeguards-heading" level={2} className="sr-only">Safeguards</Heading>
        <div className="grid grid-cols-1 gap-x-14 gap-y-12 lg:grid-cols-2">
          {sections.map(([key, section]) => (
            <section key={key} aria-labelledby={`sec-${key}`} className="flex flex-col gap-3 border-t-2 border-base-content pt-5">
              <Heading id={`sec-${key}`} level={3} size={4}>{section.heading}</Heading>
              {"intro" in section && section.intro && <Text className="text-secondary">{section.intro}</Text>}
              {"items" in section && section.items && <Ruled items={section.items} min="11rem" />}
              {"points" in section && section.points && <Points points={section.points} />}
            </section>
          ))}
        </div>
      </Band>

      <ContactBand />
    </>
  );
}
