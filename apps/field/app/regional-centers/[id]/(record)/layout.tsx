import type { ReactNode } from "react";
import { centerAt, PlaceFrame } from "@/components/place-record";
import { AddVisitLink } from "@/components/visits/add-visit-link";
import { getWords } from "@/lib/lang";
import { myCenter } from "@/lib/my-places";

export async function generateMetadata() {
  return { title: (await getWords()).t.places.centersTitle };
}

/** VISIT-18 (D-91), D-161: the frame of one Regional Center's page. */
export default async function CenterLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const [center, words] = await Promise.all([myCenter((await params).id), getWords()]);
  const { t } = words;
  return (
    <PlaceFrame
      at={centerAt(center.id)}
      name={center.name}
      list={{ label: t.places.centersTitle, href: "/regional-centers" }}
      facts={center.shortName ?? undefined}
      actions={<AddVisitLink start={{ center: center.id }} />}
      people={center.clients}
      words={words}
    >
      {children}
    </PlaceFrame>
  );
}
