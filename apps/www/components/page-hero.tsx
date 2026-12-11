import { Heading, Text } from "@wizeworks/silicaui-react";
import { Width } from "@/components/band";
import { Photo } from "@/components/photo";
import type { Photo as PhotoData } from "@/lib/photos";

/** The top of an inner page: the h1, the sentence under it, and the page's photograph. */
export function PageHero({ h1, lead, photo, children }: { h1: string; lead: string; photo?: PhotoData; children?: React.ReactNode }) {
  return (
    <section aria-labelledby="page-heading" className="bg-base-200 pb-14 pt-10 sm:pt-14 lg:pb-20">
      <Width className={`grid grid-cols-1 items-center gap-10 ${photo ? "lg:grid-cols-[1.1fr_1fr] lg:gap-14" : ""}`}>
        <div className="flex max-w-2xl flex-col gap-5">
          <Heading id="page-heading" level={1} size="display-2">{h1}</Heading>
          <Text variant="lead" className="text-secondary">{lead}</Text>
          {children}
        </div>
        {photo && (
          <div className="aspect-[3/2] overflow-hidden rounded-box">
            <Photo photo={photo} priority sizes="(min-width: 1024px) 520px, 100vw" />
          </div>
        )}
      </Width>
    </section>
  );
}
