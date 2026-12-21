import { Heading, Text } from "@wizeworks/silicaui-react";
import { whatsNewWords } from "@tendline/i18n";
import { ChangeKind, releaseDay } from "@tendline/ui/whats-new";
import { Band } from "@/components/band";
import { ContactBand } from "@/components/contact-band";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import { whatsNewContent as c } from "@/content/whats-new";
import { whatsNew } from "@/lib/pages";
import { appsOf, siteReleases } from "@/lib/releases";
import { pageGraph, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(whatsNew);
/** Built once: the notes only change with a release. */
export const dynamic = "force-static";

const { kind } = whatsNewWords("en");

/** MKT-08: what changed in each release: the notes an agency outside Tendline can follow. Newest first. */
export default function WhatsNewPage() {
  return (
    <>
      <JsonLd data={pageGraph(whatsNew)} />
      <PageHero h1={c.h1} lead={c.lead} />

      <Band tone="white">
        <div className="flex flex-col gap-16">
          {siteReleases().map((r) => (
            <section key={r.version} aria-labelledby={`release-${r.version}`} className="grid grid-cols-1 gap-4 lg:grid-cols-[16rem_1fr] lg:gap-16">
              <Heading id={`release-${r.version}`} level={2} size={5} className="lg:pt-6">{releaseDay(r.date, "en")}</Heading>
              <ul className="flex flex-col">
                {r.notes.map((n) => n.kind !== "internal" && (
                  <li key={n.id} className="flex flex-col gap-2 border-t border-base-300 py-6">
                    <p className="flex flex-wrap items-center gap-2 text-sm text-secondary">
                      <ChangeKind kind={n.kind} text={kind[n.kind]} />
                      {appsOf(n)}
                    </p>
                    <Heading level={3} size={4}>{n.en.title}</Heading>
                    <Text className="max-w-prose">{n.en.text}</Text>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Band>

      <ContactBand />
    </>
  );
}
