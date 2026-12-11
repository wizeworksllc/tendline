import { Card, CardBody } from "@wizeworks/silicaui-react";
import { ExternalLink } from "@tendline/ui/icons";
import { Band } from "@/components/band";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import { Photo } from "@/components/photo";
import { photoCredits } from "@/lib/pages";
import { allPhotos } from "@/lib/photos";
import { imageObject, pageGraph, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(photoCredits);

/**
 * MKT-02, D-37: every photograph, who took it, where it came from and its
 * licence. The people in them are photographers' models, not anyone's clients.
 */
export default function PhotoCreditsPage() {
  return (
    <>
      <JsonLd data={pageGraph(photoCredits, allPhotos.map(imageObject))} />
      <PageHero
        h1="Photo credits"
        lead="The photographs on this site show the kind of work Tendline supports. They come from StockSnap, and their photographers dedicated them to the public domain (CC0 1.0), so anyone may use them. We credit them anyway. The people in them are models, not clients of any agency."
      />
      <Band tone="white" label="credits-heading">
        <h2 id="credits-heading" className="sr-only">Photographs</h2>
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {allPhotos.map((p) => (
            <li key={p.slug} id={p.slug}>
              <Card className="h-full overflow-hidden bg-base-200">
                <div className="aspect-[3/2] overflow-hidden">
                  <Photo photo={p} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="rounded-none" />
                </div>
                <CardBody className="gap-1.5">
                  <span className="font-semibold">{p.usedFor}</span>
                  <span className="text-sm text-secondary">{p.alt}</span>
                  <span className="text-sm">Photo by {p.creator}</span>
                  <span className="flex flex-wrap gap-x-4 text-sm">
                    <a href={p.source} className="link" rel="external">Source<ExternalLink aria-hidden className="ml-1 inline size-3.5" /></a>
                    <a href={p.license.url} className="link" rel="license external">{p.license.name}</a>
                  </span>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      </Band>
    </>
  );
}
